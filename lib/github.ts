import type { Octokit } from "octokit";
import type { OutsiderPr, OutsiderStats } from "@/lib/analysis/outsiders";
import type { PrBot } from "@/lib/analysis/pr-bots";
import type { SetupFiles, SetupStep } from "@/lib/analysis/setup";
import type { IssueNow } from "@/lib/analysis/still-free";

// octokit is ESM-only; a dynamic import also works when scripts/tests load this file as CommonJS (tsx).
export async function githubClient(token?: string): Promise<Octokit> {
  const { Octokit } = await import("octokit");
  return new Octokit({ auth: token, userAgent: "repocrawler/0.1" });
}

export function parseRepoUrl(input: string): { owner: string; repo: string } | null {
  const url = input.trim();
  // Full URL (https://github.com/owner/repo, /tree/main links, git@github.com:owner/repo.git, etc.)
  const full = url.match(/github\.com[/:]([a-zA-Z0-9][a-zA-Z0-9-]*)\/([a-zA-Z0-9._-]+)/i);
  if (full) return { owner: full[1], repo: full[2].replace(/\.git$/, "") };
  // Shorthand: "owner/repo"
  const short = url.match(/^([a-zA-Z0-9][a-zA-Z0-9-]*)\/([a-zA-Z0-9._-]+)$/);
  if (short) return { owner: short[1], repo: short[2].replace(/\.git$/, "") };
  return null;
}

export interface RepoMeta {
  owner: string;
  repo: string;
  description: string | null;
  stars: number;
  forks: number;
  /** Open issues only — pull requests are not included. */
  openIssues: number;
  openPullRequests?: number;
  defaultBranch: string;
  topics: string[];
  homepageUrl: string | null;
  primaryLanguage: string | null;
  isArchived?: boolean;
  /** "owner/name" of the original when this repo is a fork. */
  forkOf?: string | null;
  issuesEnabled?: boolean;
  pullRequestsEnabled?: boolean;
  /** GitHub's "who can open PRs" setting: ALL or COLLABORATORS_ONLY. */
  pullRequestPolicy?: string;
  pushedAt?: string | null;
  license?: string | null;
  latestRelease?: { name: string; publishedAt: string | null } | null;
}

export interface LanguageStat {
  name: string;
  bytes: number;
  percent: number;
}

export interface IssueLite {
  number: number;
  title: string;
  body: string;
  labels: string[];
  /** What the project says each label means, for labels that have a description. */
  labelDescriptions?: Record<string, string>;
  commentsCount: number;
  authorLogin: string | null;
  createdAt: string;
  updatedAt: string;
  /** Last comment by a person (or the creation date); bots bump `updatedAt` but not this. */
  lastHumanActivityAt?: string;
  url: string;
  assignees?: string[];
  locked?: boolean;
  /** Open PRs in this repo that close or reference the issue. */
  linkedOpenPrs?: number[];
  /** PRs named in the issue's text that were merged after it was opened, so the work may be done. */
  mergedPrs?: number[];
}

export interface PrLite {
  number: number;
  title: string;
  mergedAt: string | null;
  createdAt: string;
  authorLogin: string | null;
  authorIsBot?: boolean;
  labels: string[];
}

export interface Maintainer {
  login: string;
  avatarUrl: string;
  /** Older analyses stored authored-PR counts here; newer ones store approvals. */
  reviewsLast30d: number;
  mergesLast30d?: number;
}

export interface DirectoryEntry {
  path: string;
  type: "dir" | "file";
}

export interface RepoDoc {
  path: string;
  text: string;
  truncated: boolean;
  /** Set when the file comes from the owner's shared ".github" repo, e.g. "fastapi/.github". */
  inheritedFrom?: string;
  /** Link to the file when it is not in this repo. */
  url?: string;
}

export interface RepoDocs {
  readme: RepoDoc | null;
  contributing: RepoDoc | null;
  prTemplate: RepoDoc | null;
  aiPolicy: RepoDoc | null;
}

/** Repo data the analysis works from (stored inside rawResult). */
export interface RepoRawData {
  meta: RepoMeta;
  languages: LanguageStat[];
  /** Issues chosen for scoring. */
  issues: IssueLite[];
  prs: PrLite[];
  contributing: string | null;
  readme: string | null;
  directoryTree: DirectoryEntry[];
  maintainers: Maintainer[];
  docs?: RepoDocs;
  /** Workflows that close PRs by themselves; null when we couldn't check. */
  prBots?: PrBot[] | null;
  /** How outsiders' PRs fared recently; null when we couldn't check. */
  outsiders?: OutsiderStats | null;
  /** Setup commands and versions from the repo's files; null when we couldn't check. */
  setup?: SetupStep[] | null;
  /** When GitHub was read; missing on older analyses. */
  fetchedAt?: string;
}

/** Everything fetched from GitHub for one repo, before any issue selection. */
export interface RepoSnapshot {
  fetchedAt: string;
  meta: RepoMeta;
  languages: LanguageStat[];
  beginnerLabels: string[];
  candidates: IssueLite[];
  mergedPrs: PrLite[];
  maintainers: Maintainer[];
  directoryTree: DirectoryEntry[];
  docs: RepoDocs;
}

export const MERGED_PR_LIMIT = 100;
const DOC_MAX_CHARS = 50_000;
const ISSUE_BODY_MAX_CHARS = 4_000;

const DOC_PATHS: Record<keyof RepoDocs, string[]> = {
  readme: ["README.md", "readme.md", "Readme.md", "README.rst", "README"],
  contributing: [
    "CONTRIBUTING.md",
    ".github/CONTRIBUTING.md",
    "docs/CONTRIBUTING.md",
    "contributing.md",
    ".github/contributing.md",
    "CONTRIBUTING.rst",
  ],
  prTemplate: [
    ".github/pull_request_template.md",
    ".github/PULL_REQUEST_TEMPLATE.md",
    "pull_request_template.md",
    "PULL_REQUEST_TEMPLATE.md",
    "docs/pull_request_template.md",
  ],
  aiPolicy: ["AI_POLICY.md", ".github/AI_POLICY.md", "docs/AI_POLICY.md"],
};

const MONOREPO_DIRS = ["packages", "apps"];

const BEGINNER_LABEL_PATTERNS = [
  /good[\s_-]*first[\s_-]*(issue|bug|pr|contribution)/i,
  /first[\s_-]*timers?/i,
  /help[\s_-]*wanted/i,
  /beginner/i,
  /\beasy\b/i,
  /starter/i,
  /up[\s_-]*for[\s_-]*grabs/i,
  /contributions?[\s_-]*welcome/i,
  /prs?[\s_-]*welcome/i,
  /ready[\s_-]*to[\s_-]*take/i,
  /^accepted$/i,
];

export function isBeginnerLabel(name: string): boolean {
  // "easy close" marks issues that are easy to close, not easy to work on.
  if (/\bclos(e|ed|ing)\b/i.test(name)) return false;
  // "help wanted candidate" is not open for PRs yet.
  if (/\bcandidate\b/i.test(name)) return false;
  return BEGINNER_LABEL_PATTERNS.some((re) => re.test(name));
}

export function isBotLogin(login: string | null | undefined): boolean {
  if (!login) return false;
  return /\[bot\]$|-bot$|^dependabot|^renovate/i.test(login);
}

export interface CommentLite {
  createdAt: string;
  body: string;
  author: { login: string; __typename?: string } | null;
}

function isAutomatedComment(c: CommentLite): boolean {
  // Some projects post the stale notice from a maintainer's own account.
  return c.author?.__typename === "Bot" || isBotLogin(c.author?.login) || /automatically marked as stale/i.test(c.body);
}

/**
 * Date of the newest comment by a person. `recent` is the tail of the thread, oldest first.
 * If that tail is all bots but older comments exist, its oldest date is used, so an issue
 * is never called quiet for longer than we know.
 */
export function lastHumanActivity(createdAt: string, recent: CommentLite[], totalCount: number): string {
  const human = recent.filter((c) => !isAutomatedComment(c)).at(-1);
  if (human) return human.createdAt;
  return totalCount > recent.length && recent.length > 0 ? recent[0].createdAt : createdAt;
}

// ─── GraphQL ───────────────────────────────────────────────────────────────

type GqlBlob = { text: string | null; byteSize: number; isTruncated: boolean } | null;
type GqlTree = { entries: Array<{ name: string; type: string }> } | null;

const DOC_KEYS = Object.keys(DOC_PATHS) as Array<keyof RepoDocs>;

/** Files GitHub takes from the owner's ".github" repo when a repo has none of its own. */
const INHERITED_DOC_KEYS = ["contributing", "prTemplate"] as const satisfies Array<keyof RepoDocs>;

function docAliases(keys: readonly (keyof RepoDocs)[] = DOC_KEYS): Array<{ alias: string; key: keyof RepoDocs; path: string }> {
  const out: Array<{ alias: string; key: keyof RepoDocs; path: string }> = [];
  for (const key of keys) {
    DOC_PATHS[key].forEach((path, i) => out.push({ alias: `${key}${i}`, key, path }));
  }
  return out;
}

function docFields(keys?: readonly (keyof RepoDocs)[]): string {
  return docAliases(keys)
    .map(
      (d) =>
        `${d.alias}: object(expression: ${JSON.stringify(`HEAD:${d.path}`)}) { ... on Blob { text byteSize isTruncated } }`,
    )
    .join("\n    ");
}

function overviewQuery(): string {
  const docs = docFields();
  const dirs = MONOREPO_DIRS.map(
    (d) => `dir_${d}: object(expression: "HEAD:${d}") { ... on Tree { entries { name type } } }`,
  ).join("\n    ");
  return `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    name
    owner { login }
    description
    stargazerCount
    forkCount
    homepageUrl
    isArchived
    parent { nameWithOwner }
    hasIssuesEnabled
    hasPullRequestsEnabled
    pullRequestCreationPolicy
    pushedAt
    licenseInfo { spdxId name }
    latestRelease { tagName publishedAt }
    defaultBranchRef { name }
    primaryLanguage { name }
    repositoryTopics(first: 20) { nodes { topic { name } } }
    languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { totalSize edges { size node { name } } }
    issues(states: OPEN) { totalCount }
    pullRequests(states: OPEN) { totalCount }
    lFirst: labels(first: 30, query: "first") { nodes { name } }
    lHelp: labels(first: 30, query: "help") { nodes { name } }
    lBeginner: labels(first: 30, query: "beginner") { nodes { name } }
    lEasy: labels(first: 30, query: "easy") { nodes { name } }
    lStarter: labels(first: 30, query: "starter") { nodes { name } }
    lGrabs: labels(first: 30, query: "grabs") { nodes { name } }
    lWelcome: labels(first: 30, query: "welcome") { nodes { name } }
    lReady: labels(first: 30, query: "ready") { nodes { name } }
    lAccepted: labels(first: 30, query: "accepted") { nodes { name } }
    root: object(expression: "HEAD:") { ... on Tree { entries { name type } } }
    ${dirs}
    ${docs}
  }
}`;
}

const ISSUE_FIELDS = `
  number title body url createdAt updatedAt locked
  author { login }
  labels(first: 20) { nodes { name description } }
  assignees(first: 5) { nodes { login } }
  comments(last: 5) { totalCount nodes { createdAt body author { login __typename } } }
  closedByPullRequestsReferences(first: 10, includeClosedPrs: false) {
    nodes { number state repository { nameWithOwner } }
  }
  timelineItems(itemTypes: [CROSS_REFERENCED_EVENT], last: 25) {
    nodes {
      ... on CrossReferencedEvent {
        source { ... on PullRequest { number state repository { nameWithOwner } } }
      }
    }
  }
`;

type GqlPrRef = { number: number; state: string; repository: { nameWithOwner: string } } | null;

type GqlIssue = {
  number: number;
  title: string;
  body: string | null;
  url: string;
  createdAt: string;
  updatedAt: string;
  locked: boolean;
  author: { login: string } | null;
  labels: { nodes: Array<{ name: string; description: string | null }> };
  assignees: { nodes: Array<{ login: string }> };
  comments: { totalCount: number; nodes: CommentLite[] };
  closedByPullRequestsReferences: { nodes: GqlPrRef[] };
  timelineItems: { nodes: Array<{ source?: GqlPrRef } | null> };
};

type GqlIssueConn = { nodes: GqlIssue[] };

type GqlActor = { login: string; avatarUrl: string } | null;

type GqlMergedPr = {
  number: number;
  title: string;
  createdAt: string;
  mergedAt: string | null;
  author: GqlActor;
  mergedBy: GqlActor;
  labels: { nodes: Array<{ name: string }> };
  reviews: { nodes: Array<{ author: GqlActor }> };
};

function toIssue(i: GqlIssue, nameWithOwner: string): IssueLite {
  const sameRepoOpen = (pr: GqlPrRef): pr is NonNullable<GqlPrRef> =>
    !!pr &&
    pr.state === "OPEN" &&
    pr.repository.nameWithOwner.toLowerCase() === nameWithOwner.toLowerCase();
  const linked = new Set<number>();
  for (const pr of i.closedByPullRequestsReferences.nodes) {
    if (sameRepoOpen(pr)) linked.add(pr.number);
  }
  for (const ev of i.timelineItems.nodes) {
    if (ev?.source && sameRepoOpen(ev.source)) linked.add(ev.source.number);
  }
  return {
    number: i.number,
    title: i.title,
    body: (i.body ?? "").slice(0, ISSUE_BODY_MAX_CHARS),
    labels: i.labels.nodes.map((l) => l.name),
    labelDescriptions: Object.fromEntries(i.labels.nodes.flatMap((l) => (l.description ? [[l.name, l.description]] : []))),
    commentsCount: i.comments.totalCount,
    authorLogin: i.author?.login ?? null,
    createdAt: i.createdAt,
    updatedAt: i.updatedAt,
    lastHumanActivityAt: lastHumanActivity(i.createdAt, i.comments.nodes, i.comments.totalCount),
    url: i.url,
    assignees: i.assignees.nodes.map((a) => a.login),
    locked: i.locked,
    linkedOpenPrs: [...linked].sort((a, b) => a - b),
  };
}

function pickDoc(repo: Record<string, unknown>, key: keyof RepoDocs): RepoDoc | null {
  for (const d of docAliases().filter((x) => x.key === key)) {
    const blob = repo[d.alias] as GqlBlob;
    if (blob?.text) {
      return {
        path: d.path,
        text: blob.text.slice(0, DOC_MAX_CHARS),
        truncated: blob.isTruncated || blob.text.length > DOC_MAX_CHARS,
      };
    }
  }
  return null;
}

function toRelease(r: { tagName: string; publishedAt: string | null } | null): RepoMeta["latestRelease"] {
  return r ? { name: r.tagName, publishedAt: r.publishedAt } : null;
}

function licenseName(l: { spdxId: string | null; name: string } | null): string | null {
  if (!l) return null;
  // GitHub says NOASSERTION when it found a licence file it doesn't recognise.
  return l.spdxId && l.spdxId !== "NOASSERTION" ? l.spdxId : "custom licence";
}

/** Marks a doc as coming from the owner's shared repo, with a path and link that say so. */
export function asInherited(doc: RepoDoc, owner: string, branch: string): RepoDoc {
  const from = `${owner}/.github`;
  return {
    ...doc,
    path: `${from}/${doc.path}`,
    inheritedFrom: from,
    url: `https://github.com/${from}/blob/${branch}/${doc.path}`,
  };
}

/** True when a GraphQL request failed only because the thing asked for doesn't exist. */
export function isNotFoundError(e: unknown): boolean {
  const errors = (e as { errors?: Array<{ type?: string }> } | null)?.errors;
  return Array.isArray(errors) && errors.length > 0 && errors.every((x) => x.type === "NOT_FOUND");
}

/** The given docs from the owner's public ".github" repo; GitHub applies these when a repo lacks its own. */
async function fetchInheritedDocs(
  gh: Octokit,
  owner: string,
  repo: string,
  keys: ReadonlyArray<(typeof INHERITED_DOC_KEYS)[number]>,
): Promise<Partial<RepoDocs>> {
  if (keys.length === 0 || repo.toLowerCase() === ".github") return {};
  const query = `
query($owner: String!) {
  repository(owner: $owner, name: ".github", followRenames: false) {
    isPrivate
    defaultBranchRef { name }
    ${docFields(keys)}
  }
}`;
  let shared: Record<string, unknown>;
  try {
    ({ repository: shared } = await gh.graphql<{ repository: Record<string, unknown> }>(query, { owner }));
  } catch (e) {
    // Most owners have no ".github" repo. Anything else is a real failure: don't report "no guide" for it.
    if (isNotFoundError(e)) return {};
    throw e;
  }
  if (shared.isPrivate) return {};
  const branch = (shared.defaultBranchRef as { name: string } | null)?.name ?? "main";
  const out: Partial<RepoDocs> = {};
  for (const key of keys) {
    const doc = pickDoc(shared, key);
    if (doc) out[key] = asInherited(doc, owner, branch);
  }
  return out;
}

/**
 * Fetches everything the analysis needs in three or four GraphQL requests: repo overview +
 * docs + folders, issue candidates, recent merged PRs, and the owner's shared guides when
 * the repo has none of its own.
 */
export async function fetchRepoSnapshot(
  gh: Octokit,
  owner: string,
  repo: string,
  opts: {
    perLabel?: number;
    recent?: number;
    /** Called as soon as the basic facts are in, before issues and PRs are read. */
    onOverview?: (overview: Pick<RepoSnapshot, "meta" | "languages">) => void;
  } = {},
): Promise<RepoSnapshot> {
  const { repository: r } = await gh.graphql<{ repository: Record<string, unknown> }>(
    overviewQuery(),
    { owner, name: repo },
  );
  const canonicalOwner = (r.owner as { login: string }).login;
  const canonicalRepo = r.name as string;
  const nameWithOwner = `${canonicalOwner}/${canonicalRepo}`;

  const langs = r.languages as { totalSize: number; edges: Array<{ size: number; node: { name: string } }> };
  const total = langs.totalSize || 1;
  const languages = langs.edges.map((e) => ({
    name: e.node.name,
    bytes: e.size,
    percent: Math.round((e.size / total) * 1000) / 10,
  }));

  const labelSet = new Set<string>();
  for (const k of ["lFirst", "lHelp", "lBeginner", "lEasy", "lStarter", "lGrabs", "lWelcome", "lReady", "lAccepted"]) {
    for (const l of (r[k] as { nodes: Array<{ name: string }> }).nodes) {
      if (isBeginnerLabel(l.name)) labelSet.add(l.name);
    }
  }
  const beginnerLabels = [...labelSet].slice(0, 6);

  const directoryTree: DirectoryEntry[] = [];
  for (const e of (r.root as GqlTree)?.entries ?? []) {
    directoryTree.push({ path: e.name, type: e.type === "tree" ? "dir" : "file" });
  }
  for (const d of MONOREPO_DIRS) {
    for (const e of (r[`dir_${d}`] as GqlTree)?.entries ?? []) {
      if (e.type === "tree") directoryTree.push({ path: `${d}/${e.name}`, type: "dir" });
    }
  }

  const meta: RepoMeta = {
    owner: canonicalOwner,
    repo: canonicalRepo,
    description: (r.description as string | null) ?? null,
    stars: r.stargazerCount as number,
    forks: r.forkCount as number,
    openIssues: (r.issues as { totalCount: number }).totalCount,
    openPullRequests: (r.pullRequests as { totalCount: number }).totalCount,
    defaultBranch: (r.defaultBranchRef as { name: string } | null)?.name ?? "main",
    topics: (r.repositoryTopics as { nodes: Array<{ topic: { name: string } }> }).nodes.map(
      (n) => n.topic.name,
    ),
    homepageUrl: (r.homepageUrl as string | null) || null,
    primaryLanguage: (r.primaryLanguage as { name: string } | null)?.name ?? null,
    isArchived: r.isArchived as boolean,
    forkOf: (r.parent as { nameWithOwner: string } | null)?.nameWithOwner ?? null,
    issuesEnabled: r.hasIssuesEnabled as boolean,
    pullRequestsEnabled: r.hasPullRequestsEnabled as boolean,
    pullRequestPolicy: (r.pullRequestCreationPolicy as string | null) ?? undefined,
    pushedAt: r.pushedAt as string | null,
    license: licenseName(r.licenseInfo as { spdxId: string | null; name: string } | null),
    latestRelease: toRelease(r.latestRelease as { tagName: string; publishedAt: string | null } | null),
  };

  opts.onOverview?.({ meta, languages });

  const ownDocs: RepoDocs = {
    readme: pickDoc(r, "readme"),
    contributing: pickDoc(r, "contributing"),
    prTemplate: pickDoc(r, "prTemplate"),
    aiPolicy: pickDoc(r, "aiPolicy"),
  };

  const missingDocs = INHERITED_DOC_KEYS.filter((key) => !ownDocs[key]);
  const [candidates, { mergedPrs, maintainers }, inheritedDocs] = await Promise.all([
    fetchIssueCandidates(gh, canonicalOwner, canonicalRepo, beginnerLabels, opts),
    fetchMergedPrsAndMaintainers(gh, canonicalOwner, canonicalRepo),
    fetchInheritedDocs(gh, canonicalOwner, canonicalRepo, missingDocs),
  ]);
  const docs: RepoDocs = { ...ownDocs, ...inheritedDocs };

  return {
    fetchedAt: new Date().toISOString(),
    meta,
    languages,
    beginnerLabels,
    candidates,
    mergedPrs,
    maintainers,
    directoryTree,
    docs,
  };

  async function fetchIssueCandidates(
    client: Octokit,
    o: string,
    n: string,
    labels: string[],
    { perLabel = 30, recent = 40 }: { perLabel?: number; recent?: number },
  ): Promise<IssueLite[]> {
    const order = "orderBy: { field: UPDATED_AT, direction: DESC }";
    const labelled = labels
      .map(
        (l, i) =>
          `l${i}: issues(states: OPEN, labels: [${JSON.stringify(l)}], first: ${perLabel}, ${order}) { nodes { ${ISSUE_FIELDS} } }`,
      )
      .join("\n");
    const query = `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    ${labelled}
    recent: issues(states: OPEN, first: ${recent}, ${order}) { nodes { ${ISSUE_FIELDS} } }
  }
}`;
    const { repository } = await client.graphql<{ repository: Record<string, GqlIssueConn> }>(
      query,
      { owner: o, name: n },
    );
    const seen = new Map<number, IssueLite>();
    for (const conn of Object.values(repository)) {
      for (const i of conn.nodes) {
        if (!seen.has(i.number)) seen.set(i.number, toIssue(i, nameWithOwner));
      }
    }
    return [...seen.values()];
  }
}

async function fetchMergedPrsAndMaintainers(
  gh: Octokit,
  owner: string,
  repo: string,
): Promise<{ mergedPrs: PrLite[]; maintainers: Maintainer[] }> {
  const query = `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: MERGED, first: ${MERGED_PR_LIMIT}, orderBy: { field: UPDATED_AT, direction: DESC }) {
      nodes {
        number title createdAt mergedAt
        author { login avatarUrl }
        mergedBy { login avatarUrl }
        labels(first: 10) { nodes { name } }
        reviews(first: 10, states: APPROVED) { nodes { author { login avatarUrl } } }
      }
    }
  }
}`;
  const { repository } = await gh.graphql<{
    repository: { pullRequests: { nodes: GqlMergedPr[] } };
  }>(query, { owner, name: repo });
  const nodes = repository.pullRequests.nodes;

  const mergedPrs: PrLite[] = nodes.map((p) => ({
    number: p.number,
    title: p.title,
    createdAt: p.createdAt,
    mergedAt: p.mergedAt,
    authorLogin: p.author?.login ?? null,
    authorIsBot: isBotLogin(p.author?.login),
    labels: p.labels.nodes.map((l) => l.name),
  }));

  const since = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const counts = new Map<string, Maintainer>();
  const bump = (actor: GqlActor, field: "mergesLast30d" | "reviewsLast30d") => {
    if (!actor?.login || isBotLogin(actor.login)) return;
    const m = counts.get(actor.login) ?? {
      login: actor.login,
      avatarUrl: actor.avatarUrl,
      reviewsLast30d: 0,
      mergesLast30d: 0,
    };
    m[field] = (m[field] ?? 0) + 1;
    counts.set(actor.login, m);
  };
  for (const p of nodes) {
    if (!p.mergedAt || Date.parse(p.mergedAt) < since) continue;
    bump(p.mergedBy, "mergesLast30d");
    const reviewers = new Set<string>();
    for (const rv of p.reviews.nodes) {
      if (rv.author && !reviewers.has(rv.author.login)) {
        reviewers.add(rv.author.login);
        bump(rv.author, "reviewsLast30d");
      }
    }
  }
  const maintainers = [...counts.values()]
    .sort(
      (a, b) =>
        (b.mergesLast30d ?? 0) + b.reviewsLast30d - ((a.mergesLast30d ?? 0) + a.reviewsLast30d),
    )
    .slice(0, 10);

  return { mergedPrs, maintainers };
}

/** Every workflow file in the repo. */
export async function fetchWorkflows(gh: Octokit, owner: string, repo: string): Promise<Array<{ name: string; text: string }>> {
  const { repository } = await gh.graphql<{
    repository: { workflows: { entries?: Array<{ name: string; object: { text?: string | null } | null }> } | null };
  }>(
    `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    workflows: object(expression: "HEAD:.github/workflows") {
      ... on Tree { entries { name object { ... on Blob { text } } } }
    }
  }
}`,
    { owner, name: repo },
  );
  return (repository.workflows?.entries ?? []).flatMap((e) =>
    /\.ya?ml$/i.test(e.name) && e.object?.text ? [{ name: e.name, text: e.object.text }] : [],
  );
}

/** The root files that say how to set the project up. */
export async function fetchSetupFiles(gh: Octokit, owner: string, repo: string): Promise<SetupFiles> {
  const blob = (alias: string, path: string) => `${alias}: object(expression: "HEAD:${path}") { ... on Blob { text } }`;
  type Blob = { text?: string | null } | null;
  const { repository: r } = await gh.graphql<{
    repository: { root: GqlTree; pkg: Blob; nvmrc: Blob; nodeVersion: Blob; pythonVersion: Blob; pyproject: Blob };
  }>(
    `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    root: object(expression: "HEAD:") { ... on Tree { entries { name type } } }
    ${blob("pkg", "package.json")}
    ${blob("nvmrc", ".nvmrc")}
    ${blob("nodeVersion", ".node-version")}
    ${blob("pythonVersion", ".python-version")}
    ${blob("pyproject", "pyproject.toml")}
  }
}`,
    { owner, name: repo },
  );
  const node = r.nvmrc?.text ? { file: ".nvmrc", text: r.nvmrc.text } : r.nodeVersion?.text ? { file: ".node-version", text: r.nodeVersion.text } : null;
  return {
    root: (r.root?.entries ?? []).map((e) => e.name),
    packageJson: r.pkg?.text ?? null,
    nodeVersion: node,
    pythonVersion: r.pythonVersion?.text ?? null,
    pyproject: r.pyproject?.text ?? null,
  };
}

/** The paths that are real files on the default branch. */
export async function existingFiles(gh: Octokit, owner: string, repo: string, paths: string[]): Promise<Set<string>> {
  if (paths.length === 0) return new Set();
  const { repository } = await gh.graphql<{ repository: Record<string, { __typename: string } | null> }>(
    `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    ${paths.map((p, i) => `f${i}: object(expression: ${JSON.stringify(`HEAD:${p}`)}) { __typename }`).join("\n    ")}
  }
}`,
    { owner, name: repo },
  );
  return new Set(paths.filter((_, i) => repository[`f${i}`]?.__typename === "Blob"));
}

/** When each of the given PRs was merged. Numbers that are issues, unmerged PRs or don't exist are left out. */
export async function fetchMergedAt(gh: Octokit, owner: string, repo: string, numbers: number[]): Promise<Map<number, string>> {
  if (numbers.length === 0) return new Map();
  type Data = { repository: Record<string, { mergedAt?: string | null } | null> };
  let data: Data;
  try {
    data = await gh.graphql<Data>(
      `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    ${numbers.map((n) => `p${n}: issueOrPullRequest(number: ${n}) { ... on PullRequest { mergedAt } }`).join("\n    ")}
  }
}`,
      { owner, name: repo },
    );
  } catch (e) {
    // A number that doesn't exist makes the whole request an error, but the others still come back with it.
    const partial = (e as { data?: Data | null }).data;
    if (!isNotFoundError(e) || !partial?.repository) throw e;
    data = partial;
  }
  return new Map(
    numbers.flatMap((n): Array<[number, string]> => {
      const mergedAt = data.repository[`p${n}`]?.mergedAt;
      return mergedAt ? [[n, mergedAt]] : [];
    }),
  );
}

/** How the given issues look on GitHub right now. */
export async function fetchIssuesNow(
  gh: Octokit,
  owner: string,
  repo: string,
  numbers: number[],
  timeoutMs: number,
): Promise<Map<number, IssueNow>> {
  if (numbers.length === 0) return new Map();
  type Issue = GqlIssue & { state: "OPEN" | "CLOSED" };
  type Data = { repository: { nameWithOwner: string } & Record<string, Issue | null | string> };
  const query = `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    nameWithOwner
    ${numbers.map((n) => `i${n}: issue(number: ${n}) { state ${ISSUE_FIELDS} }`).join("\n    ")}
  }
}`;
  let data: Data;
  try {
    data = await gh.graphql<Data>(query, { owner, name: repo, request: { signal: AbortSignal.timeout(timeoutMs) } });
  } catch (e) {
    // A deleted issue makes the whole request an error, but the others still come back with it.
    const partial = (e as { data?: Data | null }).data;
    if (!isNotFoundError(e) || !partial?.repository) throw e;
    data = partial;
  }
  return new Map(
    numbers.map((n): [number, IssueNow] => {
      const issue = data.repository[`i${n}`] as Issue | null;
      return [n, issue && { ...toIssue(issue, data.repository.nameWithOwner), closed: issue.state === "CLOSED" }];
    }),
  );
}

type GqlPerson = { login: string; __typename: string } | null;

const INSIDERS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

/** The outsiders' PRs among the 100 most recently updated merged or closed ones, without bots. */
export async function fetchOutsiderPrs(gh: Octokit, owner: string, repo: string): Promise<OutsiderPr[]> {
  const { repository } = await gh.graphql<{
    repository: {
      pullRequests: {
        nodes: Array<{
          createdAt: string;
          closedAt: string;
          mergedAt: string | null;
          authorAssociation: string;
          author: GqlPerson;
          comments: { nodes: Array<{ createdAt: string; author: GqlPerson }> };
          reviews: { nodes: Array<{ submittedAt: string | null; author: GqlPerson }> };
        }>;
      };
    };
  }>(
    `
query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: [MERGED, CLOSED], first: 100, orderBy: { field: UPDATED_AT, direction: DESC }) {
      nodes {
        createdAt closedAt mergedAt authorAssociation
        author { login __typename }
        comments(first: 10) { nodes { createdAt author { login __typename } } }
        reviews(first: 10) { nodes { submittedAt author { login __typename } } }
      }
    }
  }
}`,
    { owner, name: repo },
  );
  const isBot = (p: GqlPerson) => p?.__typename === "Bot" || isBotLogin(p?.login);
  return repository.pullRequests.nodes
    .filter((p) => !INSIDERS.has(p.authorAssociation) && !isBot(p.author))
    .map((p) => {
      const replies = [
        ...p.comments.nodes.map((c) => ({ at: c.createdAt, by: c.author })),
        ...p.reviews.nodes.map((r) => ({ at: r.submittedAt, by: r.author })),
      ].flatMap((r) => (r.at && !isBot(r.by) && r.by?.login !== p.author?.login ? [r.at] : []));
      return {
        createdAt: p.createdAt,
        closedAt: p.closedAt,
        mergedAt: p.mergedAt,
        firstReplyAt: replies.sort((x, y) => Date.parse(x) - Date.parse(y))[0] ?? null,
      };
    });
}

/** Canonical owner/name casing as GitHub stores it, or null if the repo is not visible. Throws when GitHub can't say. */
export async function resolveRepo(
  gh: Octokit,
  owner: string,
  repo: string,
): Promise<{ owner: string; repo: string } | null> {
  try {
    const { data } = await gh.rest.repos.get({ owner, repo });
    if (data.private) return null;
    return { owner: data.owner.login, repo: data.name };
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}

export function blobUrl(meta: RepoMeta, path: string): string {
  const clean = path.split("#")[0];
  return `https://github.com/${meta.owner}/${meta.repo}/blob/${meta.defaultBranch}/${clean}`;
}
