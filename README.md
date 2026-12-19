# RepoCrawler

**Contribute to any open-source project in 10 minutes, not 3 weeks.** Paste a public GitHub repo URL; get a personalized contributor onboarding path — the repo's contribution policy and PR checklist, matched issues, a map of its real folders, active maintainers, and real merge times, tailored to your skills.

---

## Status: Phase 5 — feature complete, hardening

**What an analysis does:**
1. Reads the repo through a few GitHub GraphQL requests: README, contributing guide (root, `.github/`, `docs/`, or the owner's shared `.github` repo), PR template, `AI_POLICY.md`, top-level folders (plus one level inside `packages/` and `apps/`), open issues, recent PRs, workflows and setup files.
2. Picks up to 15 open issues: active ones first (beginner-labelled, then most recently active), then stale ones, then ones with hardly any description or a label like `needs-design`. Hides only issues that are locked, assigned or linked to an open PR, and says how many.
3. Says whether outsiders can open PRs. GitHub's own settings (archived, PRs off, collaborators only) win; otherwise an LLM extracts the policy and a checklist from the full guides. Every quote must exist in the source, and the policy quote must state the policy; other claims are dropped.
4. Scores each issue's difficulty and skills with Groq, Gemini or Claude, staying within the provider's per-minute limits.
5. Ranks issues for your skills (skill aliases, stale issues always last, monorepo package/framework check) and writes a summary.
6. Adds facts read by plain code, not AI: workflows that close PRs, how many outsider PRs get merged, and setup commands with the file each comes from.
7. Checks GitHub again each time you open a result, and hides issues that were taken since.

While it runs, the page shows each step, a live activity feed and the report sections that are ready. Progress is stored in
`analysis_runs` and `analysis_events` and streamed with Server-Sent Events, so closing the tab loses nothing. A failed or
cancelled run keeps its finished steps and can be retried from there. A run counts as dead when its worker sends no heartbeat for a minute.

Medians, counts and maintainers are computed in code from GitHub data, not by the LLM. Repo text is treated as untrusted data in every prompt.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Auth.js (GitHub OAuth, read-only scopes) · Drizzle + Postgres (Neon) · Groq / Gemini / Anthropic.

---

## Quickstart

### 1. Install deps

```bash
npm install
```

### 2. Create a Neon database

1. https://console.neon.tech → create free project
2. Copy the connection string into `DATABASE_URL`

The app uses Neon's HTTP driver, so a plain local Postgres (including the one in
`docker-compose.yml`) will not work. A Neon branch is the easiest local dev database.

### 3. Create a GitHub OAuth app

- https://github.com/settings/developers → New OAuth App
- Homepage URL: `http://localhost:3000`
- Callback URL: `http://localhost:3000/api/auth/callback/github`
- Copy Client ID + generate Client Secret

### 4. Configure env

```bash
cp .env.example .env.local
# Fill in DATABASE_URL, AUTH_SECRET, AUTH_GITHUB_ID, AUTH_GITHUB_SECRET
# Generate AUTH_SECRET: openssl rand -base64 32
```

### 5. Push schema + run

```bash
npm run db:push     # creates tables in your DB; run it again after pulling schema changes
npm run dev         # http://localhost:3000
```

Sign in with GitHub → set skills → paste `github.com/vercel/next.js` → done.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at http://localhost:3000 |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check (no emit) |
| `npm run db:push` | Push schema to DB (dev — no migrations) |
| `npm run db:generate` | Generate SQL migration from schema change |
| `npm run db:studio` | Browse DB in Drizzle Studio |
| `npm test` | Unit tests (Node test runner via tsx) |
| `npm run test:e2e` | Playwright smoke tests |
| `npm run eval:snapshot` | Freeze open issues + repo data for the 10 gold repos (needs `GITHUB_TOKEN`) |
| `npm run eval:worksheet` | Write `eval/WORKSHEET.md` for hand-picking expected issues |
| `npm run eval:run -- --pipeline legacy\|current` | Score the snapshots with the old or current pipeline (`--picked`: only repos with picks; stops when the daily quota runs out and reuses finished scores next time) |
| `npm run eval:report` | Before/after P@3 and R@10 → `docs/EVAL_REPORT.md` |

### Optional env vars

| Variable | Default | Meaning |
|---|---|---|
| `DAILY_ANALYSIS_LIMIT` | unset (no limit) | Analyses (re-runs included) per user per 24h |
| `GROQ_API_KEY` | — | When set, Groq scores the issues; Gemini or Claude still does the rules and the summary, and Groq steps in when Gemini is slow or fails |
| `GROQ_TIER` | `free` | Set to `paid` on a billed Groq plan |
| `GROQ_RPM`, `GROQ_TPM` | `10`, `8000` free / none paid | Groq requests and tokens per minute; `0` disables throttling |
| `GEMINI_TIER` | `free` | Set to `paid` when your Gemini key is billed |
| `GEMINI_RPM` | `5` free / none paid | Gemini requests per minute; `0` disables throttling |
| `GEMINI_INPUT_USD_PER_MTOK`, `GEMINI_OUTPUT_USD_PER_MTOK` | — | Paid-tier prices from your Google billing page; without them cost shows "not tracked" |
| `SCORE_CONCURRENCY` | `5` | Issues scored at the same time |
| `GITHUB_TOKEN` | — | Needed for eval snapshots only; the app uses each user's OAuth token |
| `CRON_SECRET` | — | Required for `/api/cron/cleanup`; Vercel Cron sends it. Unset = the endpoint refuses all calls |

---

## Project structure

```
repocrawler/
├── app/
│   ├── (app)/              # Auth-required routes
│   │   ├── layout.tsx      # Sidebar + session guard
│   │   ├── analyze/        # Submit repo URL + see history
│   │   │   └── [owner]/[repo]/   # Analysis result
│   │   ├── contributions/  # Saved issues + PR tracker
│   │   └── profile/        # Skill profile
│   ├── (auth)/
│   │   └── signin/         # GitHub OAuth sign-in
│   ├── api/auth/[...nextauth]/   # NextAuth handlers
│   ├── layout.tsx          # Root (dark theme)
│   ├── page.tsx            # Public landing
│   └── globals.css
├── db/
│   ├── schema.ts           # users, skills, repo_analyses, contributions, saved_issues
│   └── index.ts            # DB client
├── lib/
│   ├── env.ts              # Type-safe env
│   ├── github.ts           # GraphQL snapshot of a repo
│   ├── llm.ts              # Picks the AI provider per task; JSON calls, cost
│   ├── analysis/           # select, rules, match, merge-time, synthesize, run
│   └── eval/metrics.ts     # P@k / R@k
├── scripts/eval.ts         # Snapshot eval harness (+ frozen legacy pipeline in scripts/eval/)
├── eval/                   # snapshots, picks.json, results
├── tests/unit/             # Unit tests
├── e2e/                    # Playwright
├── auth.config.ts          # Edge-safe NextAuth config
├── auth.ts                 # Full NextAuth with Drizzle adapter
├── proxy.ts                # Route protection
├── drizzle.config.ts
├── docker-compose.yml      # Optional local services (not usable as the app DB)
├── vercel.json             # Daily cron for /api/cron/cleanup
└── .github/workflows/      # ci.yml, eval.yml (started by hand)
```

---

## Roadmap

| Phase | Weeks | Ships |
|---|---|---|
| 1 — Foundation | 1 | ✅ scaffold, auth, DB, repo-submission flow |
| 2 — Analysis pipeline | 2–3 | ✅ GitHub GraphQL fetch, issue selection |
| 3 — AI synthesis | 4–5 | ✅ issue scoring, contribution rules, codebase map |
| 4 — Matching + evals | 6 | ✅ match scoring, snapshot eval harness with hand-picked gold issues |
| 5 — Launch | 7–8 | ✅ contributions sync, Playwright smoke test · ⏳ launch |

---

## License

[MIT](LICENSE)
