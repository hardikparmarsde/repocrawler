# Short eval worksheet

Pick about 3 per repo and put the numbers in `eval/picks.json`. Newest first, not ranked.
Removed: issues that were locked, assigned or had a linked open PR on the snapshot date. Nothing else was filtered.

## drizzle-team/drizzle-orm

Profile: TypeScript 4/5, Node.js 3/5, PostgreSQL 3/5, SQL 3/5

30 of 42 issues were free.

| # | Title | Labels |
|---|---|---|
| [6831](https://github.com/drizzle-team/drizzle-orm/issues/6831) | [FEATURE]: Full PostgreSQL column metadata and type handling in the native Bun SQL adapter |  |
| [6829](https://github.com/drizzle-team/drizzle-orm/issues/6829) | [BUG]: drizzle-kit export --sql is cut short when stdout is a pipe, and exits 0 |  |
| [6823](https://github.com/drizzle-team/drizzle-orm/issues/6823) | [FEATURE]: MSSQL `.output()` on tables with triggers (OUTPUT ... INTO a table variable) | enhancement |
| [6822](https://github.com/drizzle-team/drizzle-orm/issues/6822) | [BUG]: drizzle-kit pull (MSSQL) emits the same variable name for table `customers` and view `_customers` (TS2451) | bug |
| [6820](https://github.com/drizzle-team/drizzle-orm/issues/6820) | [BUG]: Relational query `where` types computed view fields (sql<T>.as()) as unknown |  |
| [6819](https://github.com/drizzle-team/drizzle-orm/issues/6819) | [BUG]: PostgreSQL interval columns lose an explicit precision of zero in migrations |  |
| [6813](https://github.com/drizzle-team/drizzle-orm/issues/6813) | [BUG]: drizzle-kit rc.6 `migrate` on SQLite under Bun fails: `bun`'s `SQL` client for SQLite must be created with `safeIntegers: true` |  |
| [6812](https://github.com/drizzle-team/drizzle-orm/issues/6812) | [Question] Does limit / offset in a nested with relation work the same on PostgreSQL, MySQL and SQLite? |  |
| [6811](https://github.com/drizzle-team/drizzle-orm/issues/6811) | [BUG]: drizzle-kit (sqlite) merge of migration branches drops foreign keys to a table one branch recreated |  |
| [6793](https://github.com/drizzle-team/drizzle-orm/issues/6793) | [BUG]: $returningId gives wrong ids on MySQL when auto_increment_increment is not 1 |  |
| [6789](https://github.com/drizzle-team/drizzle-orm/issues/6789) | [BUG]: mysql2 driver logs 'JSON column is interpreted as BINARY' warning for every nested relation row since rc.6 |  |
| [6765](https://github.com/drizzle-team/drizzle-orm/issues/6765) | [BUG]: drizzle-kit push (SQLite) fails with "no such index" when it rebuilds a table and drops one of its indexes; the rebuild is not rolled back | bug, 1.0.0-beta.* |
| [6764](https://github.com/drizzle-team/drizzle-orm/issues/6764) | [BUG]: drizzle-kit pull (SQLite) drops a column-level UNIQUE when the declared type has precision and scale, e.g. `DECIMAL(10,2) UNIQUE` | bug, 1.0.0-beta.* |
| [6763](https://github.com/drizzle-team/drizzle-orm/issues/6763) | [DOCS]: Broken link to the `all` config in eslint-plugin-drizzle README |  |
| [6762](https://github.com/drizzle-team/drizzle-orm/issues/6762) | [BUG]: #postgres has no default condition, so Vite's dependency optimizer fails on drizzle-orm/postgres | 1.0.0-beta.*, driver/postgres |
| [6756](https://github.com/drizzle-team/drizzle-orm/issues/6756) | [BUG]: [drizzle-kit 1.0.0-rc.6] PostgreSQL `pull` drops `INCLUDE` columns and `DEFERRABLE`, and writes an EXCLUDE constraint's backing index as a plain index; `push --explain` reports no changes | bug, 1.0.0-beta.*, driver/postgres |
| [6755](https://github.com/drizzle-team/drizzle-orm/issues/6755) | [BUG]: [drizzle-kit 1.0.0-rc.6] SQLite `pull` writes `customType()` for a column without a declared type, and `push` then crashes (`colBuilder.setName is not a function`) | bug, db/sqlite, 1.0.0-beta.* |
| [6754](https://github.com/drizzle-team/drizzle-orm/issues/6754) | [BUG]: [drizzle-kit 1.0.0-rc.6] PostgreSQL: changing the type of a column used by a stored generated column fails | bug |
| [6753](https://github.com/drizzle-team/drizzle-orm/issues/6753) | [BUG]: [drizzle-kit 1.0.0-rc.6] `push` applies lossy column type changes (numeric scale, timestamp precision, double → real) without asking for data-loss confirmation | bug |
| [6747](https://github.com/drizzle-team/drizzle-orm/issues/6747) | [BUG]: MySQL generate emits invalid SQL when replacing a referenced primary key with AUTO_INCREMENT (rc.6) | 1.0.0-beta.* |
| [6745](https://github.com/drizzle-team/drizzle-orm/issues/6745) | [BUG]: Escape at `drizzle-kit push`'s confirmation still applies the statements on 1.0.0-rc.6 |  |
| [6729](https://github.com/drizzle-team/drizzle-orm/issues/6729) | [BUG]: postgres/client/cf: Durable Object fails to hibernate after a completed query and pool.end() in local workerd |  |
| [6715](https://github.com/drizzle-team/drizzle-orm/issues/6715) | [BUG]: drizzle-orm/postgres/client/node loses its transport when bundled ("no transport"), because of sideEffects: false |  |
| [6706](https://github.com/drizzle-team/drizzle-orm/issues/6706) | [BUG]: migration `hash` is written and SELECTed but never compared — editing an applied migration silently diverges the database from the repo |  |
| [6665](https://github.com/drizzle-team/drizzle-orm/issues/6665) | [BUG]: drizzle-kit pull (MSSQL) omits .notNull() on primary key columns, so they are typed as nullable |  |
| [6662](https://github.com/drizzle-team/drizzle-orm/issues/6662) | [BUG]: drizzle-kit pull (MSSQL) emits foreign keys to tables excluded by tablesFilter |  |
| [4311](https://github.com/drizzle-team/drizzle-orm/issues/4311) | [BUG]: Wrong timezone conversion and mode not working when using Bun SQL | bug, priority, qb/crud, driver/bun-sql, bug/fixed-in-beta |
| [4205](https://github.com/drizzle-team/drizzle-orm/issues/4205) | [TUTORIAL]: Using in-memory Postgres when testing with vitest | docs, enhancement, docs/improvements |
| [3892](https://github.com/drizzle-team/drizzle-orm/issues/3892) | [FEATURE]: NULLS (NOT) DISTINCT for Postgres Unique Indexes | enhancement, drizzle/kit, db/postgres |
| [2479](https://github.com/drizzle-team/drizzle-orm/issues/2479) | [BUG]: D1 too many SQL variables at offset | enhancement, driver/d1 |

## TanStack/query

Profile: TypeScript 4/5, JavaScript 4/5, React 4/5, Next.js 4/5, Node.js 3/5

3 of 40 issues were free.

| # | Title | Labels |
|---|---|---|
| [11358](https://github.com/TanStack/query/issues/11358) | solid-query: STRICT_READ_UNTRACKED on Solid 2 — client()/options() read in component body (useMutation, useBaseQuery) |  |
| [10751](https://github.com/TanStack/query/issues/10751) | `queryOptions` built via currying breaks SolidJS' Reactivity |  |
| [9824](https://github.com/TanStack/query/issues/9824) | [svelte] Why can't I bind to a `createQuery` result? | package: svelte-query |

## shadcn-ui/ui

Profile: TypeScript 4/5, JavaScript 4/5, React 4/5, Next.js 4/5, Node.js 3/5

16 of 40 issues were free.

| # | Title | Labels |
|---|---|---|
| [13222](https://github.com/shadcn-ui/ui/issues/13222) | [bug]: ui-sdk NavigationMenu: the viewport keeps the first panel's width, so a wider panel opened next is cut off |  |
| [13221](https://github.com/shadcn-ui/ui/issues/13221) | [bug]: ui-sdk Toast: Toaster ignores side="top" and align="start", and align="center" moves it half its width to the left |  |
| [13219](https://github.com/shadcn-ui/ui/issues/13219) | [feat]: let a namespace point at a GitHub registry (owner/repo) and use its auth |  |
| [13215](https://github.com/shadcn-ui/ui/issues/13215) | Questionnaire: "Maximum update depth exceeded" under React Strict Mode in development (@shadcn/react 0.3.1) |  |
| [9185](https://github.com/shadcn-ui/ui/issues/9185) | [bug]: Shadcn transform style, not transforming input-otp's containerClassName | bug |
| [9097](https://github.com/shadcn-ui/ui/issues/9097) | [bug]: Font selector dropdown lacks visual scroll indicators | bug, stale? |
| [9092](https://github.com/shadcn-ui/ui/issues/9092) | [Registry Directory]: twc-ui | stale? |
| [9062](https://github.com/shadcn-ui/ui/issues/9062) | [bug]: | bug, stale? |
| [9050](https://github.com/shadcn-ui/ui/issues/9050) | [bug]: Missing use-mobile hook when using base-ui | bug, stale? |
| [9042](https://github.com/shadcn-ui/ui/issues/9042) | [bug]: Webpage break | bug, stale? |
| [9031](https://github.com/shadcn-ui/ui/issues/9031) | [Registry Directory]: LiveKit Agents UI | stale? |
| [8942](https://github.com/shadcn-ui/ui/issues/8942) | [bug]: Combobox input doesn't autofocus inside a dropdown menu | bug |
| [8915](https://github.com/shadcn-ui/ui/issues/8915) | [feat]: Allow manual filtering for CommandDialog | area: request, stale? |
| [8818](https://github.com/shadcn-ui/ui/issues/8818) | [bug]: NavigationMenuTrigger opens a blank dropdown even though content is present | bug, stale? |
| [6933](https://github.com/shadcn-ui/ui/issues/6933) | [bug]: [v4] Tooltip Arrow Overlaps Tooltip Content | bug |
| [4587](https://github.com/shadcn-ui/ui/issues/4587) | [bug]: Select Component Value Not Persisting After Page Reload | bug, stale? |

## encode/httpx

Profile: Python 4/5, FastAPI 3/5, pytest 3/5

19 of 40 issues were free.

| # | Title | Labels |
|---|---|---|
| [3781](https://github.com/encode/httpx/issues/3781) | ADD PROXY _DICT SUPPORT into this latest HTTPX |  |
| [3734](https://github.com/encode/httpx/issues/3734) | The `create_ssl_context()` call can consume a lot of memory |  |
| [3728](https://github.com/encode/httpx/issues/3728) | RuntimeError: Attempted to exit a cancel scope that isn't the current tasks's current cancel scope |  |
| [3713](https://github.com/encode/httpx/issues/3713) | Getting SSL: WRONG_VERSION_NUMBER randomly. A restart resolves for a couple of days. |  |
| [3708](https://github.com/encode/httpx/issues/3708) | test suite hangs after upgrading websockets from 13.1 to 15.0.1 |  |
| [3704](https://github.com/encode/httpx/issues/3704) | Asyncio Task Creation Delay in Python 3.12.8 Compared to Python 3.10 |  |
| [3644](https://github.com/encode/httpx/issues/3644) | Fix compatibility with Python 3.14 |  |
| [3638](https://github.com/encode/httpx/issues/3638) | Identify and close single connection in AsyncClient connection pool. |  |
| [3626](https://github.com/encode/httpx/issues/3626) | Timeouts are not applied during socks5 initialization |  |
| [3566](https://github.com/encode/httpx/issues/3566) | deque mutated / dictionary changed during iteration | http/2 |
| [3422](https://github.com/encode/httpx/issues/3422) | timeout not respected with socks5 proxy |  |
| [3383](https://github.com/encode/httpx/issues/3383) | Revisiting custom authentication. | api change |
| [3352](https://github.com/encode/httpx/issues/3352) | Clean up imports in `__init.py__` | refactor |
| [3324](https://github.com/encode/httpx/issues/3324) | Improve robustness for HTTP/2 | http/2 |
| [3238](https://github.com/encode/httpx/issues/3238) | Change default encoding to utf-8 in `normalize_header_key` and `normalize_header_value` functions |  |
| [3215](https://github.com/encode/httpx/issues/3215) | Improve async performance. | perf |
| [3072](https://github.com/encode/httpx/issues/3072) | HTTP 2.0 Throws KeyError rather than the internal exception thrown in the thread | http/2 |
| [717](https://github.com/encode/httpx/issues/717) | Custom JSON library | question |
| [304](https://github.com/encode/httpx/issues/304) | WebSockets support. | enhancement |
