# RepoCrawler Eval Report

_Generated 2026-12-18T19:26:15.622Z from frozen snapshots in `eval/snapshots/`._

Expected issues are hand-picked in `eval/picks.json`. P@3 = share of the top 3 that were picked;
R@10 = share of picks found in the top 10. A repo with no results scores 0. Repos without picks are left out.

- Before: `v1-2026-10-01` (old pipeline), run 2026-12-18
- After: `v2-2026-12-17`, run 2026-12-18

| Repo | Picks | P@3 before | P@3 after | R@10 before | R@10 after | Notes |
|---|---|---|---|---|---|---|
| `drizzle-team/drizzle-orm` | 3 | 0% | 100% | 0% | 100% |  |
| `TanStack/query` | none | — | — | — | — | before: no issues with “good first issue” / “help wanted” labels |
| `shadcn-ui/ui` | 2 | 0% | 33% | 0% | 100% | before: no issues with “good first issue” / “help wanted” labels |
| `colinhacks/zod` | none | — | — | — | — | before: no issues with “good first issue” / “help wanted” labels |
| `trpc/trpc` | none | — | — | — | — | before: no issues with “good first issue” / “help wanted” labels |
| `remix-run/remix` | none | — | — | — | — | before: no issues with “good first issue” / “help wanted” labels |
| `fastapi/fastapi` | none | — | — | — | — | before: no issues with “good first issue” / “help wanted” labels |
| `encode/httpx` | 2 | 0% | 0% | 0% | 0% | before: no issues with “good first issue” / “help wanted” labels |
| `prisma/prisma` | none | — | — | — | — | before: no issues with “good first issue” / “help wanted” labels |
| `vercel/next.js` | none | — | — | — | — |  |
| **Average** | | **0%** | **44%** | **0%** | **67%** | |

Repos without picks (not averaged): `TanStack/query`, `colinhacks/zod`, `trpc/trpc`, `remix-run/remix`, `fastapi/fastapi`, `prisma/prisma`, `vercel/next.js`

P@3 improved by 44 points.
