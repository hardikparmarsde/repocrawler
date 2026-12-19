<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-on-dark.svg">
  <img src="docs/brand/logo-on-light.svg" alt="RepoCrawler" width="320">
</picture>

### Find an open source issue you can actually work on

Paste a public GitHub repo. Get issues matched to your skills,<br>
the project's rules, and the steps to set it up, usually in a few minutes.

**[Try it live](https://repocrawler.vercel.app)** · [What you get](#what-you-get) · [How it works](#how-it-works) · [Run it yourself](#run-it-yourself) · [Results](#how-good-are-the-matches)

[![CI](https://github.com/hardikparmarsde/repocrawler/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/hardikparmarsde/repocrawler/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-34d399)](LICENSE)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

<p>
  <a href="https://repocrawler.vercel.app"><img src="docs/images/demo.gif" alt="RepoCrawler analyzing shadcn-ui/ui step by step, then showing the finished report" width="800"></a>
</p>
<p><sub>A real analysis of <code>shadcn-ui/ui</code>, sped up. It took 3 min 58 s.</sub></p>

</div>

## Why

Starting in open source is hard for reasons that have little to do with code:

- The issue you pick already has someone's pull request on it.
- The rules are spread over three files, and a bot closes your PR because you missed one.
- You can't tell if the project merges pull requests from outsiders at all.

RepoCrawler checks these things **before** you spend a weekend on them.

## What you get

Click a section to see it. All pictures come from the same `shadcn-ui/ui` report.

<details open>
<summary><b>Issues matched to your skills</b></summary>

<br>

You list your skills once. Each issue gets a difficulty, a time estimate and a match score. Issues that are assigned, locked or already have an open PR are hidden, and the report says how many. Opening the report checks GitHub again, so you don't start on something that was taken yesterday.

<img src="docs/images/matched-issues.png" alt="List of matched issues with difficulty, hours and match score, next to a recommended pick and merge statistics" width="760">

</details>

<details>
<summary><b>A checklist to follow before you open a PR</b></summary>

<br>

Each item shows the sentence it comes from and links to the file. If the quote isn't really in the file, the item is dropped.

<img src="docs/images/pr-checklist.png" alt="Checklist where every item has a quote and a link to CONTRIBUTING.md" width="560">

</details>

<details>
<summary><b>A warning about bots that close PRs</b></summary>

<br>

Read from the project's own workflow files.

<img src="docs/images/pr-bots.png" alt="Three workflow rules that can close a pull request, each with a link to its file" width="560">

</details>

<details>
<summary><b>Setup commands that come from the repo</b></summary>

<br>

Found in files like `package.json` and `.nvmrc`, not written by AI.

<img src="docs/images/setup.png" alt="Node version and install, run, build, test, lint and type check commands, each with its source file" width="560">

</details>

<details>
<summary><b>And also</b></summary>

<br>

- **Your odds:** how many recent PRs from outsiders were merged, and how long the first reply took
- **Who is active:** people who merged or approved PRs in the last 30 days
- **Folder map:** the repo's real folders, with a short note on each
- **Saved issues:** bookmark an issue and see later if it's still free
- **PR tracker:** your pull requests, and whose turn it is to act

</details>

## How it works

```mermaid
flowchart TD
    A["Paste a repo URL"] --> B["Read issues, PRs and guides"]
    B --> C["Keep up to 15 free issues"]
    C --> D["Find the contribution rules"]
    D --> E["Check each quote in its file"]
    E --> F["Score every issue"]
    F --> G["Rank them for your skills"]
    G --> H["Write summary and folder map"]

    classDef ai fill:#7c3aed,stroke:#5b21b6,color:#ffffff
    classDef code fill:#047857,stroke:#065f46,color:#ffffff
    class D,F,H ai
    class B,C,E,G code
```

**Purple** steps use AI. **Green** steps are plain code.

AI only does the parts that need reading. Anything that can be counted is counted:

| Decided by AI | Decided by code |
|---|---|
| Difficulty, hours and skills of an issue | Which issues are hidden, and the final ranking |
| Reading rules out of a guide | Checking that each quoted rule is in the guide |
| The summary and the folder notes | Merge times, merge counts, active maintainers |
| | Setup commands and PR-closing bots |

### Engineering notes

<details>
<summary><b>You can close the tab while it runs</b></summary>

<br>

The analysis runs on the server. Each step is saved to Postgres and streamed to the page with Server-Sent Events, so a refresh continues the same run instead of starting a new one. If a run fails, "Retry from this step" keeps the finished parts.

Code: [`lib/analysis/run.ts`](lib/analysis/run.ts), [`events/route.ts`](app/api/runs/%5BrunId%5D/events/route.ts)

</details>

<details>
<summary><b>Slow or used-up AI providers don't have to stop a run</b></summary>

<br>

A run has to finish within the 300 seconds the host allows, so every step has its own deadline. With both keys set, Gemini gets 10 seconds to answer for rules and the summary, then Groq takes over. Issues that can't be scored in time are listed separately instead of failing the whole report.

Code: [`lib/llm.ts`](lib/llm.ts), [`lib/deadline.ts`](lib/deadline.ts)

</details>

<details>
<summary><b>Repo text is treated as untrusted</b></summary>

<br>

Anyone can write "ignore your instructions" in an issue. Repo text is escaped, wrapped in tags, and every prompt says it is data and not instructions. This lowers the risk but can't remove it. The app also asks GitHub for read-only access, and never opens PRs or posts comments.

Code: [`lib/analysis/untrusted.ts`](lib/analysis/untrusted.ts)

</details>

<details>
<summary><b>Re-runs only pay for what changed</b></summary>

<br>

Scores are reused for issues that haven't been edited since the last report.

Code: [`lib/analysis/reuse.ts`](lib/analysis/reuse.ts)

</details>

**Built with** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Auth.js, Drizzle, Postgres on Neon, and Groq, Gemini or Claude.

## How good are the matches?

I picked good starter issues by hand, then checked if RepoCrawler finds them in a saved copy of each repo.

| | First version | After the rewrite |
|---|---|---|
| Share of the top 3 that I had picked | 0% | **44%** |
| Share of my picks found in the top 10 | 0% | **67%** |

**This is a small test.** Only 3 of the 10 saved repos have hand-picked issues, 7 in total, and the result for `encode/httpx` is still 0%. It was run on 18 December 2026. See the [full report](docs/EVAL_REPORT.md), including the bad results.

## Run it yourself

You need Node.js 22, a free [Neon](https://console.neon.tech) database, a GitHub account, and one AI key. [Groq](https://console.groq.com/keys) and [Gemini](https://aistudio.google.com/apikey) both have free plans.

**1. Get the code**

```bash
git clone https://github.com/hardikparmarsde/repocrawler.git
cd repocrawler
npm install
cp .env.example .env.local
```

**2. Create a [GitHub OAuth app](https://github.com/settings/developers)** with these values:

| Field | Value |
|---|---|
| Homepage URL | `http://localhost:3000` |
| Callback URL | `http://localhost:3000/api/auth/callback/github` |

**3. Fill in `.env.local`**

| Variable | Where to get it |
|---|---|
| `DATABASE_URL` | Neon → your project → connection string |
| `AUTH_SECRET` | Run `openssl rand -base64 32` |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | Your OAuth app |
| `GROQ_API_KEY` or `GOOGLE_API_KEY` | One is enough. With both, Groq scores the issues and steps in when Gemini is slow |

**4. Create the tables and start**

```bash
npm run db:push
npm run dev
```

Open <http://localhost:3000>, sign in, add your skills and paste a repo.

> [!IMPORTANT]
> The database must be on Neon. The app uses Neon's HTTP driver, so a normal local Postgres won't work, including the one in `docker-compose.yml`.

<details>
<summary><b>All optional settings</b></summary>

| Variable | Default | Meaning |
|---|---|---|
| `DAILY_ANALYSIS_LIMIT` | no limit | Analyses per user in 24 hours, re-runs included |
| `ANTHROPIC_API_KEY` | not set | Used for rules and the summary when there is no Gemini key, and for scoring when there is no Groq key either |
| `GROQ_TIER` | `free` | Set to `paid` on a billed Groq plan |
| `GROQ_RPM`, `GROQ_TPM` | `10`, `8000` on free, none on paid | Groq requests and tokens per minute. `0` turns the limit off |
| `GEMINI_TIER` | `free` | Set to `paid` when your Gemini key is billed |
| `GEMINI_RPM` | `5` on free, none on paid | Gemini requests per minute. `0` turns the limit off |
| `GEMINI_INPUT_USD_PER_MTOK`, `GEMINI_OUTPUT_USD_PER_MTOK` | not set | Your paid prices. Without them, cost shows as "not tracked" |
| `SCORE_CONCURRENCY` | `5` | Issues scored at the same time |
| `GITHUB_TOKEN` | not set | Only for eval snapshots and the browser tests |
| `CRON_SECRET` | not set | Protects `/api/cron/cleanup`. Without it, the endpoint refuses every call |

</details>

<details>
<summary><b>All commands</b></summary>

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check. Run a build first, because it creates some types |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests with Playwright |
| `npm run db:push` | Create or update the tables |
| `npm run db:generate` | Write a SQL migration |
| `npm run db:studio` | Browse the database |
| `npm run eval:snapshot` | Save a fresh copy of the 10 test repos |
| `npm run eval:worksheet` | Write the worksheet for picking expected issues |
| `npm run eval:run -- --pipeline current` | Score the saved repos. `legacy` runs the first version |
| `npm run eval:report` | Write `docs/EVAL_REPORT.md` |

</details>

<details>
<summary><b>Where things are</b></summary>

```text
app/              Pages and API routes
components/       UI parts, such as the live progress screen
lib/analysis/     The analysis: select, rules, score, match, summary
lib/github.ts     Everything read from GitHub
lib/llm.ts        Chooses the AI provider for each task
db/schema.ts      Database tables
eval/             Saved repos, hand-picked issues and results
tests/unit/       Unit tests
e2e/              Browser tests
```

</details>

<details>
<summary><b>Deploy to Vercel</b></summary>

<br>

1. Import your fork in Vercel and add the same variables as in `.env.local`.
2. Create a second GitHub OAuth app for your live address. The callback is `https://your-domain/api/auth/callback/github`.
3. Run `npm run db:push` once against the live database.
4. Set `DAILY_ANALYSIS_LIMIT`, so one person can't use up your AI limit.

</details>

## Good to know

- **Public repos only.** You sign in with GitHub, and the app asks for read-only access to your profile and email.
- **The live site uses free AI plans.** The daily limit is shared by everyone. If it's used up, the app tells you about when to try again.
- **Difficulty and hours are AI estimates.** Read the issue and ask the maintainers before you start.

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/hardikparmarsde/repocrawler/issues). A wrong match is useful too: send the repo, the issue number and what you expected.

For a code change, open an issue first. Then run these before your PR:

```bash
npm run lint && npm test && npm run build
```

## License

[MIT](LICENSE)
