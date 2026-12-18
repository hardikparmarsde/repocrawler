#!/usr/bin/env tsx
/**
 * Snapshot-based eval harness.
 *
 *   npm run eval:snapshot          # freeze open issues + repo data for the gold set (needs GITHUB_TOKEN)
 *   npm run eval:worksheet         # write eval/WORKSHEET.md so a human can pick expected issues
 *   npm run eval:run -- --pipeline legacy|current [--fresh] [--db] [--picked]
 *                                  # --picked: only repos with picks; finished scores are reused after a stop
 *   npm run eval:report            # docs/EVAL_REPORT.md: before/after per repo, from eval/picks.json
 *
 * Expected issues live in eval/picks.json and are picked by hand. Repos without
 * picks are left out of the averages. "No results" counts as 0.
 */
import "./eval/load-env";

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { and, eq } from "drizzle-orm";
import { githubClient, fetchRepoSnapshot, type DirectoryEntry, type RepoSnapshot } from "../lib/github";
import { prepareRepo } from "../lib/analysis/fetch";
import { extractRules, scoreIssue } from "../lib/analysis/synthesize";
import { matchIssues } from "../lib/analysis/match";
import { ownNames } from "../lib/analysis/prompts";
import { limitParallel } from "../lib/analysis/run";
import { generateJson, llmProvider } from "../lib/llm";
import { SCORE_SCHEMA } from "../lib/gemini";
import { QuotaExhaustedError } from "../lib/quota";
import { env } from "../lib/env";
import { PROMPT_VERSION, type IssueScore } from "../lib/analysis/types";
import type { RepoRules } from "../lib/analysis/rules";
import { mean, scoreRepo } from "../lib/eval/metrics";
import { GOLD_SET, fileKey, profileText, repoKey, type GoldQuery } from "./eval/gold-set";
import {
  LEGACY_SYSTEM,
  LEGACY_VERSION,
  legacyMatch,
  legacyParseScore,
  legacyRepoContextBlock,
  legacyScoreIssuePrompt,
  legacySelect,
} from "./eval/legacy";

const ROOT = join(process.cwd(), "eval");
const SNAP_DIR = join(ROOT, "snapshots");
const CACHE_DIR = join(ROOT, "cache");
const RESULTS_DIR = join(ROOT, "results");
const PICKS_PATH = join(ROOT, "picks.json");

type Pipeline = "legacy" | "current";

interface SnapshotFile {
  snapshot: RepoSnapshot;
  /** What the old fetchDirectoryTree returned (recursive, first 100 entries). */
  legacyTree: DirectoryEntry[];
}

interface RepoResult {
  repo: string;
  label: string;
  scoredIssues: number;
  failedIssues: number;
  retrieved: number[];
  latencyMs: number;
  costCents: number;
  note?: string;
}

interface ResultsFile {
  pipeline: Pipeline;
  promptVersion: string;
  provider: string;
  runAt: string;
  snapshotsFetchedAt: Record<string, string>;
  repos: RepoResult[];
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

function writeJson(path: string, data: unknown) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
}

function loadSnapshot(q: GoldQuery): SnapshotFile | null {
  const path = join(SNAP_DIR, `${fileKey(q)}.json`);
  return existsSync(path) ? readJson<SnapshotFile>(path) : null;
}

function loadPicks(): Record<string, number[]> {
  return existsSync(PICKS_PATH) ? readJson<Record<string, number[]>>(PICKS_PATH) : {};
}

// ─── snapshot ──────────────────────────────────────────────────────────────

async function snapshot() {
  if (!process.env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is required (GitHub GraphQL needs a token).");
  const gh = await githubClient(process.env.GITHUB_TOKEN);
  for (const q of GOLD_SET) {
    process.stdout.write(`[snapshot] ${repoKey(q)} … `);
    try {
      const snap = await fetchRepoSnapshot(gh, q.owner, q.repo);
      let legacyTree: DirectoryEntry[] = [];
      try {
        const { data } = await gh.rest.git.getTree({
          owner: q.owner,
          repo: q.repo,
          tree_sha: snap.meta.defaultBranch,
          recursive: "false",
        });
        legacyTree = (data.tree ?? [])
          .filter((e) => e.path && (e.type === "tree" || e.type === "blob"))
          .map((e) => ({ path: e.path!, type: e.type === "tree" ? ("dir" as const) : ("file" as const) }))
          .slice(0, 100);
      } catch {
        legacyTree = [];
      }
      writeJson(join(SNAP_DIR, `${fileKey(q)}.json`), { snapshot: snap, legacyTree } satisfies SnapshotFile);
      console.log(`${snap.candidates.length} open issues, beginner labels: ${snap.beginnerLabels.join(", ") || "none"}`);
    } catch (e) {
      console.log(`failed: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (!existsSync(PICKS_PATH)) {
    writeJson(PICKS_PATH, Object.fromEntries(GOLD_SET.map((q) => [repoKey(q), [] as number[]])));
  }
}

// ─── worksheet ─────────────────────────────────────────────────────────────

function cell(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/[\r\n]+/g, " ").slice(0, 110);
}

function worksheet() {
  const lines: string[] = [
    "# Eval worksheet — pick the issues a contributor with this profile should start with",
    "",
    "For each repo, choose 3–5 issue numbers you would recommend, then put them in `eval/picks.json`,",
    'for example `"TanStack/query": [1234, 1240, 1301]`. Issues are listed by number, newest first —',
    "this is not the app's ranking. Assignee and linked open PR are shown so you can judge if an issue is really free.",
    "",
  ];
  for (const q of GOLD_SET) {
    const file = loadSnapshot(q);
    lines.push(`## ${repoKey(q)}`, "");
    if (!file) {
      lines.push("_No snapshot yet._", "");
      continue;
    }
    const s = file.snapshot;
    lines.push(
      `Profile: ${profileText(q.profile)}  `,
      `Snapshot taken ${s.fetchedAt.slice(0, 10)} · ${s.candidates.length} open issues listed (all with a beginner label, plus the ${40} most recently updated)`,
      "",
      "| # | Title | Labels | Assignee | Linked open PR | Updated | Link |",
      "|---|---|---|---|---|---|---|",
    );
    for (const i of [...s.candidates].sort((a, b) => b.number - a.number)) {
      lines.push(
        `| ${i.number} | ${cell(i.title)} | ${cell(i.labels.join(", "))} | ${cell((i.assignees ?? []).join(", ")) || "—"} | ${
          (i.linkedOpenPrs ?? []).map((n) => `#${n}`).join(", ") || "—"
        } | ${i.updatedAt.slice(0, 10)} | [open](${i.url}) |`,
      );
    }
    lines.push("");
  }
  writeFileSync(join(ROOT, "WORKSHEET.md"), lines.join("\n"));
  console.log(`✓ Wrote eval/WORKSHEET.md`);
}

// ─── run ───────────────────────────────────────────────────────────────────

interface Cache {
  promptVersion: string;
  /** Scores from different models are never mixed in one run. */
  scorer?: string;
  scores: Record<string, IssueScore | { failed: string }>;
  rules?: RepoRules;
}

async function runPipeline(pipeline: Pipeline, opts: { fresh: boolean; db: boolean; picked: boolean }) {
  const promptVersion = pipeline === "legacy" ? LEGACY_VERSION : PROMPT_VERSION;
  const scorer = llmProvider("scorer");
  const results: ResultsFile = {
    pipeline,
    promptVersion,
    provider: scorer,
    runAt: new Date().toISOString(),
    snapshotsFetchedAt: {},
    repos: [],
  };

  const resultsPath = join(RESULTS_DIR, `${pipeline}.json`);
  const previous = existsSync(resultsPath) ? readJson<ResultsFile>(resultsPath) : null;
  const picks = loadPicks();
  for (const q of GOLD_SET) {
    if (opts.picked && !picks[repoKey(q)]?.length) continue;
    const file = loadSnapshot(q);
    if (!file) {
      console.log(`[eval:${pipeline}] ${repoKey(q)}: no snapshot, skipped`);
      continue;
    }
    results.snapshotsFetchedAt[repoKey(q)] = file.snapshot.fetchedAt;
    const cachePath = join(CACHE_DIR, pipeline, `${fileKey(q)}.json`);
    const cached = !opts.fresh && existsSync(cachePath) ? readJson<Cache>(cachePath) : null;
    const usable = cached?.promptVersion === promptVersion ? cached : null;
    const cache: Cache = {
      promptVersion,
      scorer,
      scores: usable && (usable.scorer ?? "gemini") === scorer ? usable.scores : {},
      rules: usable?.rules,
    };
    const saveCache = () => writeJson(cachePath, cache);

    const started = Date.now();
    let costCents = 0;
    let modelCalls = 0;
    let retrieved: number[];
    let scoredIssues = 0;
    let failedIssues = 0;
    let note: string | undefined;

    if (pipeline === "legacy") {
      const raw = legacySelect(file.snapshot, file.legacyTree);
      const context = legacyRepoContextBlock(raw);
      const scores: IssueScore[] = [];
      await limitParallel(raw.issues, env.SCORE_CONCURRENCY, async (issue) => {
        const hit = cache.scores[issue.number];
        if (hit && !("failed" in hit)) return void scores.push(hit);
        try {
          modelCalls++;
          const resp = await generateJson({
            role: "scorer",
            system: LEGACY_SYSTEM,
            context,
            prompt: legacyScoreIssuePrompt(issue),
            geminiSchema: SCORE_SCHEMA,
            maxTokens: 400,
            temperature: 0.2,
          });
          const score = legacyParseScore(issue.number, resp.text);
          costCents += resp.costCents;
          cache.scores[issue.number] = score;
          scores.push(score);
        } catch (e) {
          if (e instanceof QuotaExhaustedError) throw e;
          // Old eval dropped issues whose scoring threw.
          cache.scores[issue.number] = { failed: e instanceof Error ? e.message.slice(0, 200) : String(e) };
        }
        saveCache();
      });
      scoredIssues = scores.length;
      failedIssues = raw.issues.length - scores.length;
      retrieved = legacyMatch(raw.issues, scores, q.profile).slice(0, 10);
      if (raw.issues.length === 0) note = "no issues with “good first issue” / “help wanted” labels";
    } else {
      const { raw, selection } = prepareRepo(file.snapshot);
      let rules = cache.rules;
      if (!rules || rules.status === "failed") {
        modelCalls++;
        const r = await extractRules(raw);
        rules = r.rules;
        costCents += r.usage.costCents;
        cache.rules = rules;
        saveCache();
      }
      const scores: IssueScore[] = [];
      await limitParallel(raw.issues, env.SCORE_CONCURRENCY, async (issue) => {
        const hit = cache.scores[issue.number];
        if (hit && !("failed" in hit)) return void scores.push(hit);
        try {
          modelCalls++;
          const r = await scoreIssue(raw, issue, rules!);
          costCents += r.costCents;
          cache.scores[issue.number] = r.score;
          scores.push(r.score);
        } catch (e) {
          if (e instanceof QuotaExhaustedError) throw e;
          cache.scores[issue.number] = { failed: e instanceof Error ? e.message.slice(0, 200) : String(e) };
        }
        saveCache();
      });
      scoredIssues = scores.length;
      failedIssues = raw.issues.length - scores.length;
      const matched = matchIssues(raw.issues, scores, q.profile, { ownNames: ownNames(raw), requiredLabel: rules.requiredLabel }, Date.parse(file.snapshot.fetchedAt));
      retrieved = matched.slice(0, 10).map((m) => m.issue.number);
      if (raw.issues.length === 0) note = `no issues left: ${selection.checked} checked`;
    }

    let latencyMs = Date.now() - started;
    if (modelCalls === 0) {
      // Everything came from the cache: keep the time and cost of the run that did the work.
      const earlier =
        previous?.promptVersion === promptVersion && previous.provider === scorer
          ? previous.repos.find((r) => r.repo === repoKey(q))
          : undefined;
      if (earlier) ({ latencyMs, costCents } = earlier);
    }
    results.repos.push({ repo: repoKey(q), label: q.label, scoredIssues, failedIssues, retrieved, latencyMs, costCents, note });
    // Deliberately not printing the ranking: picks must be made without seeing it.
    console.log(
      `[eval:${pipeline}] ${repoKey(q)}: scored ${scoredIssues}, failed ${failedIssues}, ${modelCalls} model calls, ${(latencyMs / 1000).toFixed(0)}s${note ? ` (${note})` : ""}`,
    );
  }

  writeJson(resultsPath, results);
  console.log(`✓ Wrote eval/results/${pipeline}.json`);
  if (opts.db) await writeToDb(results);
}

async function writeToDb(results: ResultsFile) {
  const { db } = await import("../db");
  const { evalQueries, evalRuns } = await import("../db/schema");
  const picks = loadPicks();
  for (const r of results.repos) {
    const q = GOLD_SET.find((g) => repoKey(g) === r.repo)!;
    const expected = picks[r.repo] ?? [];
    const existing = await db
      .select({ id: evalQueries.id })
      .from(evalQueries)
      .where(and(eq(evalQueries.owner, q.owner), eq(evalQueries.repo, q.repo), eq(evalQueries.label, q.label)));
    if (existing.length > 1) {
      console.warn(`  ! ${r.repo}: ${existing.length} duplicate eval_queries rows (not deleted; all updated)`);
    }
    let queryId: string;
    if (existing.length > 0) {
      await db
        .update(evalQueries)
        .set({ profileJson: q.profile, expectedIssues: expected })
        .where(and(eq(evalQueries.owner, q.owner), eq(evalQueries.repo, q.repo), eq(evalQueries.label, q.label)));
      queryId = existing[0].id;
    } else {
      const [row] = await db
        .insert(evalQueries)
        .values({ label: q.label, owner: q.owner, repo: q.repo, profileJson: q.profile, expectedIssues: expected })
        .returning({ id: evalQueries.id });
      queryId = row.id;
    }
    const m = scoreRepo(r.retrieved, expected);
    if (!m) continue;
    await db.insert(evalRuns).values({
      evalQueryId: queryId,
      retrievedIssues: r.retrieved,
      precisionAt3: Math.round(m.precisionAt3 * 10000),
      recallAt10: Math.round(m.recallAt10 * 10000),
      latencyMs: r.latencyMs,
      costCents: Math.round(r.costCents),
      promptVersion: `${results.pipeline}:${results.promptVersion}`,
    });
  }
  console.log("✓ Wrote eval runs to the database");
}

// ─── report ────────────────────────────────────────────────────────────────

function pct(v: number | null): string {
  return v === null ? "—" : `${Math.round(v * 100)}%`;
}

function report() {
  const picks = loadPicks();
  const load = (p: Pipeline) => {
    const path = join(RESULTS_DIR, `${p}.json`);
    return existsSync(path) ? readJson<ResultsFile>(path) : null;
  };
  const before = load("legacy");
  const after = load("current");

  const lines: string[] = [
    "# RepoCrawler Eval Report",
    "",
    `_Generated ${new Date().toISOString()} from frozen snapshots in \`eval/snapshots/\`._`,
    "",
    "Expected issues are hand-picked in `eval/picks.json`. P@3 = share of the top 3 that were picked;",
    "R@10 = share of picks found in the top 10. A repo with no results scores 0. Repos without picks are left out.",
    "",
    `- Before: ${before ? `\`${before.promptVersion}\` (old pipeline), run ${before.runAt.slice(0, 10)}` : "not run"}`,
    `- After: ${after ? `\`${after.promptVersion}\`, run ${after.runAt.slice(0, 10)}` : "not run"}`,
    "",
    "| Repo | Picks | P@3 before | P@3 after | R@10 before | R@10 after | Notes |",
    "|---|---|---|---|---|---|---|",
  ];

  const agg = { pB: [] as number[], pA: [] as number[], rB: [] as number[], rA: [] as number[] };
  const missing: string[] = [];
  for (const q of GOLD_SET) {
    const key = repoKey(q);
    const expected = picks[key] ?? [];
    const b = before?.repos.find((r) => r.repo === key);
    const a = after?.repos.find((r) => r.repo === key);
    const mb = b ? scoreRepo(b.retrieved, expected) : null;
    const ma = a ? scoreRepo(a.retrieved, expected) : null;
    if (expected.length === 0) missing.push(key);
    if (mb) { agg.pB.push(mb.precisionAt3); agg.rB.push(mb.recallAt10); }
    if (ma) { agg.pA.push(ma.precisionAt3); agg.rA.push(ma.recallAt10); }
    const notes = [b?.note && `before: ${b.note}`, a?.note && `after: ${a.note}`, (a?.failedIssues ?? 0) > 0 && `${a!.failedIssues} failed scores`]
      .filter(Boolean)
      .join("; ");
    lines.push(
      `| \`${key}\` | ${expected.length || "none"} | ${pct(mb?.precisionAt3 ?? null)} | ${pct(ma?.precisionAt3 ?? null)} | ${pct(mb?.recallAt10 ?? null)} | ${pct(ma?.recallAt10 ?? null)} | ${notes} |`,
    );
  }
  lines.push(
    `| **Average** | | **${pct(mean(agg.pB))}** | **${pct(mean(agg.pA))}** | **${pct(mean(agg.rB))}** | **${pct(mean(agg.rA))}** | |`,
    "",
  );
  if (missing.length) lines.push(`Repos without picks (not averaged): ${missing.map((m) => `\`${m}\``).join(", ")}`, "");

  const pB = mean(agg.pB);
  const pA = mean(agg.pA);
  if (pB !== null && pA !== null) {
    lines.push(
      pA > pB
        ? `P@3 improved by ${Math.round((pA - pB) * 100)} points.`
        : pA === pB
          ? "P@3 did not change."
          : `P@3 got worse by ${Math.round((pB - pA) * 100)} points.`,
      "",
    );
  }

  mkdirSync(join(process.cwd(), "docs"), { recursive: true });
  writeFileSync(join(process.cwd(), "docs", "EVAL_REPORT.md"), lines.join("\n"));
  console.log(lines.join("\n"));
}

// ─── cli ───────────────────────────────────────────────────────────────────

const [cmd, ...args] = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

async function main() {
  if (cmd === "snapshot") await snapshot();
  else if (cmd === "worksheet") worksheet();
  else if (cmd === "run") {
    const pipeline = option("pipeline");
    if (pipeline !== "legacy" && pipeline !== "current") throw new Error("--pipeline legacy|current is required");
    await runPipeline(pipeline, { fresh: flag("fresh"), db: flag("db"), picked: flag("picked") });
  } else if (cmd === "report") report();
  else {
    console.log("Usage: tsx scripts/eval.ts <snapshot|worksheet|run|report>");
    process.exitCode = 1;
  }
}

main().then(
  () => process.exit(process.exitCode ?? 0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
