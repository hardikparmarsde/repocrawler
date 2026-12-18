# Eval worksheet — pick the issues a contributor with this profile should start with

For each repo, choose 3–5 issue numbers you would recommend, then put them in `eval/picks.json`,
for example `"TanStack/query": [1234, 1240, 1301]`. Issues are listed by number, newest first —
this is not the app's ranking. Assignee and linked open PR are shown so you can judge if an issue is really free.

## drizzle-team/drizzle-orm

Profile: TypeScript 4/5, Node.js 3/5, PostgreSQL 3/5, SQL 3/5  
Snapshot taken 2026-12-17 · 42 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 6831 | [FEATURE]: Full PostgreSQL column metadata and type handling in the native Bun SQL adapter |  | — | — | 2026-12-17 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6831) |
| 6829 | [BUG]: drizzle-kit export --sql is cut short when stdout is a pipe, and exits 0 |  | — | — | 2026-12-17 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6829) |
| 6828 | [FEATURE]: Implement true 1-RTT wire batching (executeBatch / single-Sync) for DrizzlePostgresClient.batch and |  | Sukairo-02 | — | 2026-12-17 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6828) |
| 6823 | [FEATURE]: MSSQL `.output()` on tables with triggers (OUTPUT ... INTO a table variable) | enhancement | — | — | 2026-12-14 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6823) |
| 6822 | [BUG]: drizzle-kit pull (MSSQL) emits the same variable name for table `customers` and view `_customers` (TS24 | bug | — | — | 2026-12-16 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6822) |
| 6820 | [BUG]: Relational query `where` types computed view fields (sql<T>.as()) as unknown |  | — | — | 2026-12-14 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6820) |
| 6819 | [BUG]: PostgreSQL interval columns lose an explicit precision of zero in migrations |  | — | — | 2026-12-12 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6819) |
| 6813 | [BUG]: drizzle-kit rc.6 `migrate` on SQLite under Bun fails: `bun`'s `SQL` client for SQLite must be created w |  | — | — | 2026-12-10 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6813) |
| 6812 | [Question] Does limit / offset in a nested with relation work the same on PostgreSQL, MySQL and SQLite? |  | — | — | 2026-12-11 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6812) |
| 6811 | [BUG]: drizzle-kit (sqlite) merge of migration branches drops foreign keys to a table one branch recreated |  | — | — | 2026-12-10 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6811) |
| 6793 | [BUG]: $returningId gives wrong ids on MySQL when auto_increment_increment is not 1 |  | — | — | 2026-12-10 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6793) |
| 6789 | [BUG]: mysql2 driver logs 'JSON column is interpreted as BINARY' warning for every nested relation row since r |  | — | — | 2026-12-10 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6789) |
| 6765 | [BUG]: drizzle-kit push (SQLite) fails with "no such index" when it rebuilds a table and drops one of its inde | bug, 1.0.0-beta.* | — | — | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6765) |
| 6764 | [BUG]: drizzle-kit pull (SQLite) drops a column-level UNIQUE when the declared type has precision and scale, e | bug, 1.0.0-beta.* | — | — | 2026-12-14 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6764) |
| 6763 | [DOCS]: Broken link to the `all` config in eslint-plugin-drizzle README |  | — | — | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6763) |
| 6762 | [BUG]: #postgres has no default condition, so Vite's dependency optimizer fails on drizzle-orm/postgres | 1.0.0-beta.*, driver/postgres | — | — | 2026-12-09 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6762) |
| 6756 | [BUG]: [drizzle-kit 1.0.0-rc.6] PostgreSQL `pull` drops `INCLUDE` columns and `DEFERRABLE`, and writes an EXCL | bug, 1.0.0-beta.*, driver/postgres | — | — | 2026-12-11 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6756) |
| 6755 | [BUG]: [drizzle-kit 1.0.0-rc.6] SQLite `pull` writes `customType()` for a column without a declared type, and  | bug, db/sqlite, 1.0.0-beta.* | — | — | 2026-12-11 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6755) |
| 6754 | [BUG]: [drizzle-kit 1.0.0-rc.6] PostgreSQL: changing the type of a column used by a stored generated column fa | bug | — | — | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6754) |
| 6753 | [BUG]: [drizzle-kit 1.0.0-rc.6] `push` applies lossy column type changes (numeric scale, timestamp precision,  | bug | — | — | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6753) |
| 6750 | [BUG]: drizzle-kit v1 (PostgreSQL) drops NOT NULL from generated columns added to an existing table (regressio | 1.0.0-beta.* | — | #6776 | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6750) |
| 6747 | [BUG]: MySQL generate emits invalid SQL when replacing a referenced primary key with AUTO_INCREMENT (rc.6) | 1.0.0-beta.* | — | — | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6747) |
| 6745 | [BUG]: Escape at `drizzle-kit push`'s confirmation still applies the statements on 1.0.0-rc.6 |  | — | — | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6745) |
| 6729 | [BUG]: postgres/client/cf: Durable Object fails to hibernate after a completed query and pool.end() in local w |  | — | — | 2026-12-17 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6729) |
| 6715 | [BUG]: drizzle-orm/postgres/client/node loses its transport when bundled ("no transport"), because of sideEffe |  | — | — | 2026-12-09 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6715) |
| 6713 | [BUG]: Postgres client ignores `connectionString` and connects to localhost |  | Sukairo-02 | #6776 | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6713) |
| 6712 | [BUG]: Postgres HTTP clients read past the row when a shape declares extra columns |  | Sukairo-02 | #6776 | 2026-12-11 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6712) |
| 6709 | [postgres/effect] Lazy connect, connect-failure errors and codec options on the layer config (blocking a swap  |  | Sukairo-02 | — | 2026-12-09 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6709) |
| 6708 | [BUG]: DrizzlePostgresClient.layer eagerly opens a connection on layer build, breaking lazy per-request scopes | bug, db/postgres, 1.0.0-beta.* | herkulano | — | 2026-12-14 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6708) |
| 6706 | [BUG]: migration `hash` is written and SELECTed but never compared — editing an applied migration silently div |  | — | — | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6706) |
| 6665 | [BUG]: drizzle-kit pull (MSSQL) omits .notNull() on primary key columns, so they are typed as nullable |  | — | — | 2026-12-14 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6665) |
| 6662 | [BUG]: drizzle-kit pull (MSSQL) emits foreign keys to tables excluded by tablesFilter |  | — | — | 2026-12-14 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6662) |
| 6564 | [BUG]: drizzle-kit pull (MSSQL) crashes on computed columns when the login lacks VIEW DEFINITION |  | — | #6573 | 2026-12-14 | [open](https://github.com/drizzle-team/drizzle-orm/issues/6564) |
| 4311 | [BUG]: Wrong timezone conversion and mode not working when using Bun SQL | bug, priority, qb/crud, driver/bun-sql, bug/fixed-in-beta | — | — | 2026-12-08 | [open](https://github.com/drizzle-team/drizzle-orm/issues/4311) |
| 4205 | [TUTORIAL]: Using in-memory Postgres when testing with vitest | docs, enhancement, docs/improvements | — | — | 2026-12-10 | [open](https://github.com/drizzle-team/drizzle-orm/issues/4205) |
| 3892 | [FEATURE]: NULLS (NOT) DISTINCT for Postgres Unique Indexes | enhancement, drizzle/kit, db/postgres | — | — | 2026-12-09 | [open](https://github.com/drizzle-team/drizzle-orm/issues/3892) |
| 2611 | [FEATURE]: SQLite `.primaryKey().notNull()` | db/sqlite, improvement, priority | — | #6168 | 2026-12-12 | [open](https://github.com/drizzle-team/drizzle-orm/issues/2611) |
| 2479 | [BUG]: D1 too many SQL variables at offset | enhancement, driver/d1 | — | — | 2026-12-13 | [open](https://github.com/drizzle-team/drizzle-orm/issues/2479) |
| 1826 | [BUG]: | good first issue, improvement, priority, qb/crud, has-pr | L-Mario564 | #3649, #5226, #5799 | 2026-02-12 | [open](https://github.com/drizzle-team/drizzle-orm/issues/1826) |
| 1818 | [BUG]: `not` type doesn't work with `and` and `or` | good first issue, improvement, priority, qb/crud | — | #2452, #4821, #5529, #6007 | 2026-09-02 | [open](https://github.com/drizzle-team/drizzle-orm/issues/1818) |
| 1083 | [FEATURE]: Default select for custom types | enhancement, qb/crud | — | #1423, #5437, #5746, #5796, #6090, #6249, #6292, #6349, #6387, #6394, #6425, #6445, #6485, #6546 | 2026-12-17 | [open](https://github.com/drizzle-team/drizzle-orm/issues/1083) |
| 554 | Allow wrapping the column in custom SQL for custom types | enhancement, db/sqlite, db/mysql, db/postgres, qb/crud | — | #1423, #5746, #5754, #6090, #6249, #6292, #6349, #6394, #6425, #6445, #6546 | 2026-12-09 | [open](https://github.com/drizzle-team/drizzle-orm/issues/554) |

## TanStack/query

Profile: TypeScript 4/5, JavaScript 4/5, React 4/5, Next.js 4/5, Node.js 3/5  
Snapshot taken 2026-12-17 · 40 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 12852 | A pending save can recreate a record after persister.removeQueries() resolves |  | — | #12855, #12866 | 2026-12-15 | [open](https://github.com/TanStack/query/issues/12852) |
| 12851 | experimental_createQueryPersister can save an optimistic update instead of the fetch result |  | — | #12855, #12856 | 2026-12-15 | [open](https://github.com/TanStack/query/issues/12851) |
| 12850 | experimental_createQueryPersister can refetch a removed query after restoring it |  | — | #12855, #12856, #12857 | 2026-12-15 | [open](https://github.com/TanStack/query/issues/12850) |
| 12837 | vue-query: QueryClient is not assignable to query-core's QueryClient under exactOptionalPropertyTypes (isMutat |  | — | #12849 | 2026-12-15 | [open](https://github.com/TanStack/query/issues/12837) |
| 12823 | solid-query v6: `setMutationDefaults` / `defaultOptions.mutations` callbacks never run with `useMutation` |  | — | #12858 | 2026-12-11 | [open](https://github.com/TanStack/query/issues/12823) |
| 12822 | solid-query v6: async `onMutate` is not awaited, though its types and docs still promise a rollback result |  | — | #12825 | 2026-12-11 | [open](https://github.com/TanStack/query/issues/12822) |
| 12805 | [solid-query v6] Pending query is not serialized into the shell, so an early client entry fetches again and re |  | — | #12806 | 2026-12-10 | [open](https://github.com/TanStack/query/issues/12805) |
| 12756 | experimental_createQueryPersister: unhandled rejections from the restore refetch, the save, and storage cleanu |  | — | #12761, #12793, #12855 | 2026-12-05 | [open](https://github.com/TanStack/query/issues/12756) |
| 12729 | useClearResetErrorBoundary crashes entire app when useContext returns undefined (React 19.x) — Uncaught TypeEr |  | — | #12737 | 2026-12-03 | [open](https://github.com/TanStack/query/issues/12729) |
| 12700 | Devtools picture-in-picture: window.open reuses a cross-origin popup named TSQD-Devtools-Panel (SecurityError) |  | — | #12702, #12711 | 2026-11-26 | [open](https://github.com/TanStack/query/issues/12700) |
| 12665 | solid-query v6: useQuery shows only the first chunk of a streamedQuery until the stream ends |  | — | #12804 | 2026-12-09 | [open](https://github.com/TanStack/query/issues/12665) |
| 12581 | React Query Devtools retains detached transition targets through bundled Kobalte registry |  | — | #12726 | 2026-11-30 | [open](https://github.com/TanStack/query/issues/12581) |
| 12561 | Removed cache entries retain or recreate garbage-collection timers after clear() |  | — | #12712 | 2026-11-26 | [open](https://github.com/TanStack/query/issues/12561) |
| 12552 | [eslint-plugin-query] `exhaustive-deps` rule ignores top-level `<script>` variables in `.svelte` files |  | — | #12553, #12807 | 2026-11-07 | [open](https://github.com/TanStack/query/issues/12552) |
| 12529 | A hydrated query that rejects ignores the reader's `retry` and `retryDelay` |  | — | #12511 | 2026-11-05 | [open](https://github.com/TanStack/query/issues/12529) |
| 12485 | [svelte-query] A result key first read after the query settled stays stale: the component's copy refreshes onl |  | — | #12755 | 2026-11-01 | [open](https://github.com/TanStack/query/issues/12485) |
| 12466 | solid-query 6.0.0-rc.5: useBaseQuery bumps its version signal on observerAdded/observerRemoved, remounting <Sh |  | — | #12720, #12759 | 2026-12-03 | [open](https://github.com/TanStack/query/issues/12466) |
| 12213 | [query-broadcast-client-experimental] broadcastQueryClient: an `added` event overwrites a receiving query that |  | — | #12563, #12704, #12840 | 2026-10-20 | [open](https://github.com/TanStack/query/issues/12213) |
| 12031 | solid-query 6.0.0-rc.5: onCacheEvent throws NotReadyError during a Solid 2 (rc.14+) transition landing |  | — | #12736 | 2026-10-15 | [open](https://github.com/TanStack/query/issues/12031) |
| 11903 | solid-query: EFFECT_RELAY_TEAR on Solid 2 when a query key changes — useBaseQuery relays the result through a  |  | — | #12126 | 2026-12-16 | [open](https://github.com/TanStack/query/issues/11903) |
| 11587 | svelte-query: query subscriptions survive effect-root disposal after async Svelte update | package: svelte-query | DogPawHat | #12627, #12789 | 2026-11-18 | [open](https://github.com/TanStack/query/issues/11587) |
| 11541 | `createQuery`/`createQueries`: a `queryFn` that reads reactive state before its first `await` causes an infini |  | — | #11542 | 2026-09-18 | [open](https://github.com/TanStack/query/issues/11541) |
| 11358 | solid-query: STRICT_READ_UNTRACKED on Solid 2 — client()/options() read in component body (useMutation, useBas |  | — | — | 2026-09-04 | [open](https://github.com/TanStack/query/issues/11358) |
| 11185 | solid-query v6: useQueries doesn't attach to the new hydration channel from #11168 |  | — | #12696 | 2026-09-17 | [open](https://github.com/TanStack/query/issues/11185) |
| 11102 | [vue-query] queryClient.fetchQuery passes getter options through without unwrapping |  | — | #11103 | 2026-10-01 | [open](https://github.com/TanStack/query/issues/11102) |
| 10904 | [vue-query] useQuery rejects spreading a queryOptions() result + override since v5.98.0 |  | — | #10975 | 2026-08-16 | [open](https://github.com/TanStack/query/issues/10904) |
| 10751 | `queryOptions` built via currying breaks SolidJS' Reactivity |  | — | — | 2026-08-29 | [open](https://github.com/TanStack/query/issues/10751) |
| 10145 | HydrationBoundary ignores/skips server-prefetched query when a parent useQuery with same key is rendered befor |  | — | #11318 | 2026-08-27 | [open](https://github.com/TanStack/query/issues/10145) |
| 9955 | Solid Suspense is triggered on data access after checking isSuccess when loaded by ensureQueryData | package: solid-query | — | #11230 | 2026-08-15 | [open](https://github.com/TanStack/query/issues/9955) |
| 9824 | [svelte] Why can't I bind to a `createQuery` result? | package: svelte-query | — | — | 2026-09-19 | [open](https://github.com/TanStack/query/issues/9824) |
| 9740 | Query V6 for Svelte warning on building | package: svelte-query | lachlancollins | — | 2025-10-12 | [open](https://github.com/TanStack/query/issues/9740) |
| 9729 | Svelte createQuery doesn't support passing in a persister properly | package: svelte-query | — | #10885 | 2025-10-12 | [open](https://github.com/TanStack/query/issues/9729) |
| 9610 | HydrationBoundary double fetching on subsequent visits |  | — | #9968, #11137 | 2026-02-26 | [open](https://github.com/TanStack/query/issues/9610) |
| 9399 | Hydration error using loading state of useQuery when prefetching |  | — | #11500, #12766 | 2026-10-03 | [open](https://github.com/TanStack/query/issues/9399) |
| 8873 | [Solid-query] reconcile called multiple times on every request | package: solid-query | — | #12741 | 2026-11-04 | [open](https://github.com/TanStack/query/issues/8873) |
| 8840 | when using preload in solidstart, the query runs again on the client | package: solid-query | IdhayaBastine15 | #11256 | 2026-08-22 | [open](https://github.com/TanStack/query/issues/8840) |
| 8772 | Mutation status incorrect after navigation in SvelteKit | package: svelte-query | — | #12828 | 2026-08-22 | [open](https://github.com/TanStack/query/issues/8772) |
| 7814 | Dependency Dashboard |  | lachlancollins | — | 2026-12-17 | [open](https://github.com/TanStack/query/issues/7814) |
| 7522 | [Bug?]: Result type of combine works not as expected | types, package: solid-query | — | #11239 | 2025-12-27 | [open](https://github.com/TanStack/query/issues/7522) |
| 2142 | broadcastQueryClient doesn't keep cache between tabs | package: broadcast-client | — | #11397 | 2026-06-29 | [open](https://github.com/TanStack/query/issues/2142) |

## shadcn-ui/ui

Profile: TypeScript 4/5, JavaScript 4/5, React 4/5, Next.js 4/5, Node.js 3/5  
Snapshot taken 2026-12-17 · 40 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 13222 | [bug]: ui-sdk NavigationMenu: the viewport keeps the first panel's width, so a wider panel opened next is cut  |  | — | — | 2026-12-17 | [open](https://github.com/shadcn-ui/ui/issues/13222) |
| 13221 | [bug]: ui-sdk Toast: Toaster ignores side="top" and align="start", and align="center" moves it half its width  |  | — | — | 2026-12-17 | [open](https://github.com/shadcn-ui/ui/issues/13221) |
| 13219 | [feat]: let a namespace point at a GitHub registry (owner/repo) and use its auth |  | — | — | 2026-12-17 | [open](https://github.com/shadcn-ui/ui/issues/13219) |
| 13215 | Questionnaire: "Maximum update depth exceeded" under React Strict Mode in development (@shadcn/react 0.3.1) |  | — | — | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/13215) |
| 13214 | [bug]: Sheet animation direction is not reversed in RTL mode | bug | — | #13217 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/13214) |
| 13205 | [bug]: Base UI ToggleGroup ignores ArrowUp/ArrowDown with orientation="vertical" |  | — | #13210 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/13205) |
| 13202 | [bug]: SidebarRail and Carousel stop working when you pass a handler | bug | — | #13203, #13208 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/13202) |
| 13200 | [bug]: Sidebar does not scroll when collapsed to icons | bug | — | #13204, #13206 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/13200) |
| 13189 | [bug]: base ButtonGroup: the `has-[select[aria-hidden=true]:last-child]` rule never matches with Base UI and p |  | — | #13194 | 2026-12-15 | [open](https://github.com/shadcn-ui/ui/issues/13189) |
| 13188 | [bug]: ui-sdk Slider: a plain-number value renders a second thumb, and keyboard focus shows no ring |  | — | #13207 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/13188) |
| 13187 | [bug]: ui-sdk popups: content inherits the text alignment around its trigger, so content opened from centred t |  | — | #13191 | 2026-12-15 | [open](https://github.com/shadcn-ui/ui/issues/13187) |
| 13186 | [bug]: Dropdown Menu items override their children's colours while highlighted |  | — | #13198 | 2026-12-15 | [open](https://github.com/shadcn-ui/ui/issues/13186) |
| 13178 | [bug]: CLI: when a prompt can't be answered (stdin closed), `add` and `init` stop without doing the work and e |  | — | #13182 | 2026-12-15 | [open](https://github.com/shadcn-ui/ui/issues/13178) |
| 13145 | [bug]: skills security audit fails with critical warning | bug | — | #13148, #13167 | 2026-12-12 | [open](https://github.com/shadcn-ui/ui/issues/13145) |
| 13141 | [bug]: ui-sdk Accordion jumps at the end of opening when a nested item starts expanded |  | — | #13166 | 2026-12-12 | [open](https://github.com/shadcn-ui/ui/issues/13141) |
| 13109 | [bug]: ui-sdk Button: a disabled button with focusableWhenDisabled looks and hovers like an enabled one |  | — | #13125 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/13109) |
| 13015 | [bug]: ui-sdk styles: popup content lags behind its trigger while scrolling (duration-100 transitions its posi | bug | — | #13016 | 2026-12-17 | [open](https://github.com/shadcn-ui/ui/issues/13015) |
| 12549 | [bug]: MessageScroller: Space/arrow keys typed in an input inside the viewport release follow mode |  | — | #12559 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/12549) |
| 10799 | [bug]: shadcn add fails on Windows when an ancestor directory name contains a dot (workspace ui alias truncate |  | — | #10813, #11391 | 2026-12-12 | [open](https://github.com/shadcn-ui/ui/issues/10799) |
| 9185 | [bug]: Shadcn transform style, not transforming input-otp's containerClassName | bug | — | — | 2026-12-17 | [open](https://github.com/shadcn-ui/ui/issues/9185) |
| 9108 | [bug]: Base ui select with large items keeps moving | bug, stale? | — | #9112 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/9108) |
| 9097 | [bug]: Font selector dropdown lacks visual scroll indicators | bug, stale? | — | — | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/9097) |
| 9092 | [Registry Directory]: twc-ui | stale? | — | — | 2026-12-15 | [open](https://github.com/shadcn-ui/ui/issues/9092) |
| 9079 | [feat]: add `-c / --configPath` arg for CLI | area: request, stale? | — | #9080 | 2026-12-15 | [open](https://github.com/shadcn-ui/ui/issues/9079) |
| 9066 | [bug]: Can't use Geist Sans font when using the new "Create a Project" page | bug, stale? | — | #9176 | 2026-12-14 | [open](https://github.com/shadcn-ui/ui/issues/9066) |
| 9062 | [bug]: | bug, stale? | — | — | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/9062) |
| 9050 | [bug]: Missing use-mobile hook when using base-ui | bug, stale? | — | — | 2026-12-14 | [open](https://github.com/shadcn-ui/ui/issues/9050) |
| 9046 | [bug]: calendar component can not pass ref | bug, stale? | — | #9082 | 2026-12-15 | [open](https://github.com/shadcn-ui/ui/issues/9046) |
| 9042 | [bug]: Webpage break | bug, stale? | — | — | 2026-12-13 | [open](https://github.com/shadcn-ui/ui/issues/9042) |
| 9035 | [bug]: MCP always returns Radix dependency | bug, stale? | — | #12824 | 2026-12-12 | [open](https://github.com/shadcn-ui/ui/issues/9035) |
| 9031 | [Registry Directory]: LiveKit Agents UI | stale? | — | — | 2026-12-12 | [open](https://github.com/shadcn-ui/ui/issues/9031) |
| 9028 | [bug]: The calendar selected day text hover color is broken in the new shadcn project editor | bug, stale? | — | #9041 | 2026-12-13 | [open](https://github.com/shadcn-ui/ui/issues/9028) |
| 9010 | [Registry Directory]: Manifest | stale? | — | #9100 | 2026-12-11 | [open](https://github.com/shadcn-ui/ui/issues/9010) |
| 9003 | [bug]: Clipped Focus Outline | bug, stale? | — | #9005 | 2026-12-11 | [open](https://github.com/shadcn-ui/ui/issues/9003) |
| 8942 | [bug]: Combobox input doesn't autofocus inside a dropdown menu | bug | — | — | 2026-12-11 | [open](https://github.com/shadcn-ui/ui/issues/8942) |
| 8915 | [feat]: Allow manual filtering for CommandDialog | area: request, stale? | — | — | 2026-12-12 | [open](https://github.com/shadcn-ui/ui/issues/8915) |
| 8818 | [bug]: NavigationMenuTrigger opens a blank dropdown even though content is present | bug, stale? | — | — | 2026-12-13 | [open](https://github.com/shadcn-ui/ui/issues/8818) |
| 7736 | [bug]: Components are exporting constants and functions causing Fast Refresh lint issue | bug, stale? | — | #11556 | 2026-12-16 | [open](https://github.com/shadcn-ui/ui/issues/7736) |
| 6933 | [bug]: [v4] Tooltip Arrow Overlaps Tooltip Content | bug | — | — | 2026-12-13 | [open](https://github.com/shadcn-ui/ui/issues/6933) |
| 4587 | [bug]: Select Component Value Not Persisting After Page Reload | bug, stale? | — | — | 2026-12-11 | [open](https://github.com/shadcn-ui/ui/issues/4587) |

## colinhacks/zod

Profile: TypeScript 4/5, Node.js 3/5, PostgreSQL 3/5, SQL 3/5  
Snapshot taken 2026-12-17 · 40 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 6841 | Add a CI check against `push(...)` spreads in core |  | — | — | 2026-12-16 | [open](https://github.com/colinhacks/zod/issues/6841) |
| 6840 | z.compile: `.validate()` re-parses every rejected input when a schema uses `.trim()` or `.toLowerCase()` |  | — | — | 2026-12-16 | [open](https://github.com/colinhacks/zod/issues/6840) |
| 6839 | fromJSONSchema: a `$ref` ending in `/` resolves to its parent and accepts any value |  | — | — | 2026-12-16 | [open](https://github.com/colinhacks/zod/issues/6839) |
| 6838 | `.max()` on `z.set()` and `z.map()` counts entries before element transforms merge them |  | — | — | 2026-12-16 | [open](https://github.com/colinhacks/zod/issues/6838) |
| 6835 | `z.templateLiteral()` rejects valid input when a part's regex ends in an escaped `\$` |  | — | — | 2026-12-16 | [open](https://github.com/colinhacks/zod/issues/6835) |
| 6834 | zod/compile: a refine under `z.lazy()`, `z.xor()` or a `when` check runs three times on invalid input |  | — | — | 2026-12-17 | [open](https://github.com/colinhacks/zod/issues/6834) |
| 6833 | toJSONSchema: `.lowercase()` and `.uppercase()` drop a string format's `format` |  | — | — | 2026-12-14 | [open](https://github.com/colinhacks/zod/issues/6833) |
| 6830 | z.fromJSONSchema ignores a schema in additionalProperties when patternProperties is present |  | — | — | 2026-12-16 | [open](https://github.com/colinhacks/zod/issues/6830) |
| 6825 | v4: z.core.File restates size: number, which breaks environments with a narrower global File |  | — | — | 2026-12-14 | [open](https://github.com/colinhacks/zod/issues/6825) |
| 6824 | Some root devDependencies are unused |  | — | — | 2026-12-13 | [open](https://github.com/colinhacks/zod/issues/6824) |
| 6822 | toJSONSchema with io: "input" overflows the stack on a recursive lazy that describes itself |  | — | — | 2026-12-12 | [open](https://github.com/colinhacks/zod/issues/6822) |
| 6807 | Docs: lazy locale loading example redeclares `locale` (SyntaxError) |  | — | — | 2026-12-11 | [open](https://github.com/colinhacks/zod/issues/6807) |
| 6806 | Docs: Zod Mini file example `z.mime("image/png")` rejects valid PNG files |  | — | — | 2026-12-15 | [open](https://github.com/colinhacks/zod/issues/6806) |
| 6805 | Add Basque (`eu`) locale |  | — | — | 2026-12-11 | [open](https://github.com/colinhacks/zod/issues/6805) |
| 6804 | `z.email()` rejects addresses at internationalized TLDs in their ASCII form (`user@example.xn--p1ai`) |  | — | — | 2026-12-11 | [open](https://github.com/colinhacks/zod/issues/6804) |
| 6803 | Restore the way to limit the number of UTF-16 code units (.length) in a string; v4.5.0 broke everything |  | — | — | 2026-12-11 | [open](https://github.com/colinhacks/zod/issues/6803) |
| 6802 | [Question] In Zod 4, does .transform() still run after a failed .refine(), and what's the recommended pattern  |  | — | — | 2026-12-11 | [open](https://github.com/colinhacks/zod/issues/6802) |
| 6800 | z.emoji() accepts arbitrary ASCII digits/#/asterisks alongside an emoji and standalone U+20E3 |  | — | — | 2026-12-13 | [open](https://github.com/colinhacks/zod/issues/6800) |
| 6799 | z.uuid() rejects uppercase RFC 9562 Max UUID (FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF) |  | — | — | 2026-12-08 | [open](https://github.com/colinhacks/zod/issues/6799) |
| 6798 | toJSONSchema() emits non-finite literals for z.literal(NaN/Infinity) and invalid type null for duplicate null  |  | — | — | 2026-12-08 | [open](https://github.com/colinhacks/zod/issues/6798) |
| 6797 | docs: ZodFunction link in the v4 changelog points to a missing anchor |  | — | — | 2026-12-08 | [open](https://github.com/colinhacks/zod/issues/6797) |
| 6795 | Ecosystem: add validonce to Utilities |  | — | — | 2026-12-12 | [open](https://github.com/colinhacks/zod/issues/6795) |
| 6793 | pt / pt-BR locales: `invalid_format` glues "d" onto the format name ("Formato dlowercase inválido") |  | — | — | 2026-12-04 | [open](https://github.com/colinhacks/zod/issues/6793) |
| 6792 | Reconsider deprecation of isOptional and isNullable |  | — | — | 2026-12-03 | [open](https://github.com/colinhacks/zod/issues/6792) |
| 6788 | perf(v4): Classic schemas allocate a processJSONSchema closure per instance; sharing one hook per processor cu |  | — | — | 2026-12-01 | [open](https://github.com/colinhacks/zod/issues/6788) |
| 6784 | `z.toJSONSchema` applies checks declared before `.trim()` / `.toLowerCase()` / `.overwrite()` to the transform |  | — | — | 2026-12-03 | [open](https://github.com/colinhacks/zod/issues/6784) |
| 6783 | z.enum().options drops string enum aliases and changes -0 to +0 |  | — | — | 2026-12-04 | [open](https://github.com/colinhacks/zod/issues/6783) |
| 6781 | Importing zod in Node loads all 63 locale modules at startup |  | — | — | 2026-12-07 | [open](https://github.com/colinhacks/zod/issues/6781) |
| 6780 | ko locale: options run into 또는, stray spaces before endings, English type names before Korean particles |  | — | — | 2026-12-05 | [open](https://github.com/colinhacks/zod/issues/6780) |
| 6779 | z.stringFormat() silently passes when given an async predicate |  | — | — | 2026-12-07 | [open](https://github.com/colinhacks/zod/issues/6779) |
| 6778 | Add better support for `.default()` within codecs |  | — | — | 2026-12-11 | [open](https://github.com/colinhacks/zod/issues/6778) |
| 6777 | toJSONSchema: an intersection with a titled or referenced member still emits an unsatisfiable allOf |  | — | — | 2026-12-03 | [open](https://github.com/colinhacks/zod/issues/6777) |
| 6749 | [BUG]: `fromJSONSchema` silently drops `minItems` and `maxItems` when `items` is omitted |  | — | — | 2026-12-02 | [open](https://github.com/colinhacks/zod/issues/6749) |
| 6748 | Ecosystem: add dynotable-orm to Powered by Zod |  | — | — | 2026-12-12 | [open](https://github.com/colinhacks/zod/issues/6748) |
| 6747 | `not_multiple_of` issue types `divisor` as `number`, but `z.bigint().multipleOf()` stores a bigint there |  | — | — | 2026-12-07 | [open](https://github.com/colinhacks/zod/issues/6747) |
| 6721 | Feature request: `z.deepStrict()`, like `z.deepPartial()` for unknown keys |  | — | — | 2026-12-12 | [open](https://github.com/colinhacks/zod/issues/6721) |
| 6677 | Type `$ZodIssueInvalidStringFormat` should include a `origin` field |  | — | — | 2026-12-03 | [open](https://github.com/colinhacks/zod/issues/6677) |
| 6668 | multipleOf accepts odd integers above ~1e15 |  | — | — | 2026-12-13 | [open](https://github.com/colinhacks/zod/issues/6668) |
| 6629 | `z.jwt()` rejects valid tokens whose header contains `-` or `_` |  | — | — | 2026-12-04 | [open](https://github.com/colinhacks/zod/issues/6629) |
| 6619 | Rollup tries to interpret references to `@__PURE__` annotations in Zod's comments |  | — | — | 2026-12-16 | [open](https://github.com/colinhacks/zod/issues/6619) |

## trpc/trpc

Profile: TypeScript 4/5, JavaScript 4/5, React 4/5, Next.js 4/5, Node.js 3/5  
Snapshot taken 2026-12-17 · 41 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 8303 | CONTRIBUTING lists ./www/README.md, which no longer exists on main |  | — | #8306 | 2026-12-14 | [open](https://github.com/trpc/trpc/issues/8303) |
| 7183 | feat: ReactQueryOptions doesnt infer select from data selectors | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/7183) |
| 7064 | feat: Controlling retry behavior of `useSubscription` | next-major/definite | — | #7934, #8230, #8246 | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/7064) |
| 7030 | feat: Official tRPC Testing Harness Package | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/7030) |
| 6999 | feat: allow users to customize http response more | next-major/maybe | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6999) |
| 6978 | feat: Bind return type of a procedure to the input type of the `output` schema | ✅ accepted-PRs-welcome | — | #8228 | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6978) |
| 6950 | feat: support using fetchEventSource for subscriptions | next-major/definite, ✅ accepted-PRs-welcome | — | #8230, #8246, #8247 | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6950) |
| 6936 | feat: customize lastEventId input field name | next-major/definite | — | #8246 | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6936) |
| 6892 | feat: overwrite input in middleware | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6892) |
| 6891 | feat: tanstack db adapter | next-major/maybe | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6891) |
| 6862 | Bug: useInfiniteQuery causes 400 Bad Request after .invalidate() due to auto-injected cursor: undefined | next-major/definite, 🐛 bug: unconfirmed | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6862) |
| 6835 | feat: AppRouter Type Generation | next-major/maybe | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6835) |
| 6800 | feat: Support defining type maps as an escape hatch | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6800) |
| 6779 | feat: support tanstack solid query | next-major/maybe | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6779) |
| 6772 | feat: Support enhancing the context | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6772) |
| 6664 | feat: Expose client contexts | 🔎 needs more investigation/info, next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6664) |
| 6388 | feat: Adapter for firebase callable functions | next-major/maybe | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/6388) |
| 6306 | feat: Better structural sharing in tanstack-query | next-major/definite, ✅ accepted-PRs-welcome | — | — | 2026-11-03 | [open](https://github.com/trpc/trpc/issues/6306) |
| 6203 | Extending Meta with middlewares / concat / plugins | @trpc/server | — | — | 2026-09-20 | [open](https://github.com/trpc/trpc/issues/6203) |
| 5995 | TCP adapter | next-major/maybe | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/5995) |
| 5883 | docs: WebSocket docs improvements | 📚 documentation / examples, ✅ accepted-PRs-welcome | — | #8251 | 2026-09-12 | [open](https://github.com/trpc/trpc/issues/5883) |
| 5846 | feat: support for Streaming responses to be reflected in useMutation data | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/5846) |
| 5787 | feat(server): extending `.output()`s | @trpc/server, ✅ accepted-PRs-welcome | — | — | 2026-11-04 | [open](https://github.com/trpc/trpc/issues/5787) |
| 5625 | docs: Current cacheing docs are invalid for NextJS App Router  | 📚 documentation / examples | — | — | 2026-11-03 | [open](https://github.com/trpc/trpc/issues/5625) |
| 5618 | feat: support Pusher/Ably/WSaaS for subscriptions | next-major/maybe | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/5618) |
| 5581 | feat: Client side error transformation | next-major/definite, ✅ accepted-PRs-welcome | — | #8246 | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/5581) |
| 5455 | feat: better `cacheTag` control in next app dir layouts | next-major/definite | — | #7920 | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/5455) |
| 5113 | feat: Ability to merge routers with different contexts | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/5113) |
| 5004 | feat: publishing AppRouter without hassle | ⏭  major bump needed, next-major/maybe | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/5004) |
| 4978 | feat: support lambda@edge in AWS Lambda adapter | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/4978) |
| 4876 | feat: TRPC Proxy Client's context type | next-major/definite, ✅ accepted-PRs-welcome | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/4876) |
| 4757 | feat: createCaller alternative for single procedure | next-major/definite, ✅ accepted-PRs-welcome | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/4757) |
| 4448 | docs: useQuery abortOnUnmount has more effects than the name and documentation suggest | 📚 documentation / examples, next-major/definite, 👋 free for all | — | #7934, #8267 | 2026-12-05 | [open](https://github.com/trpc/trpc/issues/4448) |
| 4423 | Dependency Dashboard |  | — | — | 2026-12-17 | [open](https://github.com/trpc/trpc/issues/4423) |
| 4257 | feat(server): Stricter types for `AnyRouter` etc | @trpc/server, 🧙🏻  typescript wizardry, ✅ accepted-PRs-welcome | — | #8295 | 2026-12-12 | [open](https://github.com/trpc/trpc/issues/4257) |
| 4066 | feat: Allow middlewares to intercept and override procedure result | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/4066) |
| 3958 | docs: recommendations on how to handle "dependency injection" | 📚 documentation / examples, next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/3958) |
| 3708 | feat: Client router support for API context | next-major/definite, ✅ accepted-PRs-welcome | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/3708) |
| 3629 | Generic TanStack Query Adapters | next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/3629) |
| 1963 | Add a way to access the `ctx` in the `input` parsers | 🙋‍♂️ help wanted, next-major/definite | — | — | 2026-11-02 | [open](https://github.com/trpc/trpc/issues/1963) |
| 1290 | 👋 Who's using tRPC?  | 🙋‍♂️ help wanted, 👉 good first issue | — | — | 2026-01-30 | [open](https://github.com/trpc/trpc/issues/1290) |

## remix-run/remix

Profile: TypeScript 4/5, JavaScript 4/5, React 4/5, Next.js 4/5, Node.js 3/5  
Snapshot taken 2026-12-17 · 34 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 12580 | ContentDisposition parameter names are matched case sensitively |  | — | — | 2026-12-17 | [open](https://github.com/remix-run/remix/issues/12580) |
| 12560 | Avoid passing OTP codes via chat and CLI arguments in publish-placeholder-package |  | — | — | 2026-12-15 | [open](https://github.com/remix-run/remix/issues/12560) |
| 12549 | CI: third-party GitHub Actions are referenced by tag rather than commit SHA |  | — | #12550 | 2026-12-11 | [open](https://github.com/remix-run/remix/issues/12549) |
| 12542 | A navigation the server answers with a 5xx shows nothing, even when it sent a page |  | — | #12545 | 2026-12-10 | [open](https://github.com/remix-run/remix/issues/12542) |
| 12541 | Navigation keeps the previous page's values in form fields nobody touched |  | — | #12544 | 2026-12-10 | [open](https://github.com/remix-run/remix/issues/12541) |
| 12527 | Frame stream reader removes any `<template id>` from streamed frame HTML |  | — | #12528 | 2026-12-09 | [open](https://github.com/remix-run/remix/issues/12527) |
| 12512 | remix test: a failing assert.deepEqual doesn't show actual and expected |  | — | #12514 | 2026-12-05 | [open](https://github.com/remix-run/remix/issues/12512) |
| 12476 | href() generates URLs its own route doesn't match when a pattern starts with an optional segment |  | — | — | 2026-12-04 | [open](https://github.com/remix-run/remix/issues/12476) |
| 12389 | `@remix-run/fetch-router`: a `Middleware` gets `RequestContext<any, []>`, so it can't read what earlier middle |  | brophdawg11 | — | 2026-11-30 | [open](https://github.com/remix-run/remix/issues/12389) |
| 12380 | [Docs]: Document subpath imports as the alternative to tsconfig path aliases |  | — | #12381 | 2026-11-23 | [open](https://github.com/remix-run/remix/issues/12380) |
| 12363 | Controlled date and time inputs undo what the user picks or types |  | — | #12366 | 2026-11-20 | [open](https://github.com/remix-run/remix/issues/12363) |
| 12362 | staticFiles() makes filesystem calls for every page request |  | — | #12365 | 2026-11-20 | [open](https://github.com/remix-run/remix/issues/12362) |
| 12361 | compression() compresses every response at Brotli quality 11 |  | — | #12364 | 2026-11-20 | [open](https://github.com/remix-run/remix/issues/12361) |
| 12324 | component: an undefined or null host prop removes its attribute on every render |  | — | #12555 | 2026-11-18 | [open](https://github.com/remix-run/remix/issues/12324) |
| 12304 | Session flash messages can disappear across server-rendered frames |  | — | #12305 | 2026-11-14 | [open](https://github.com/remix-run/remix/issues/12304) |
| 12287 | assets: bare specifiers in `export … from` and dynamic `import()` are not rewritten |  | — | — | 2026-11-12 | [open](https://github.com/remix-run/remix/issues/12287) |
| 12283 | `@remix-run/component`: Back restores the wrong scroll position in Safari when the page takes longer than 300  |  | — | — | 2026-11-12 | [open](https://github.com/remix-run/remix/issues/12283) |
| 12236 | `@remix-run/headers`: `ContentSecurityPolicy` re-derives directive names on every build |  | — | #12235 | 2026-11-09 | [open](https://github.com/remix-run/remix/issues/12236) |
| 12157 | component-hmr: context.get(Provider) returns undefined after a hot update of the provider's own module |  | — | #12250 | 2026-11-02 | [open](https://github.com/remix-run/remix/issues/12157) |
| 12141 | [Docs]: Middleware scoping, frames and crawlers, prefetch caching, and routes in client entries |  | — | — | 2026-10-30 | [open](https://github.com/remix-run/remix/issues/12141) |
| 12140 | Considering: client navigation when a link redirects to another origin |  | — | — | 2026-10-30 | [open](https://github.com/remix-run/remix/issues/12140) |
| 12139 | Considering: handling cancelled sign-ins in `finishExternalAuth()` |  | — | — | 2026-10-30 | [open](https://github.com/remix-run/remix/issues/12139) |
| 12138 | Considering: deterministic client entry IDs in server renders |  | — | — | 2026-10-30 | [open](https://github.com/remix-run/remix/issues/12138) |
| 12137 | Considering: `logger()` default format logs query strings |  | — | — | 2026-10-30 | [open](https://github.com/remix-run/remix/issues/12137) |
| 12136 | Considering: HTTPS for `createTestServer()` so WebKit e2e tests work with `upgrade-insecure-requests` |  | — | — | 2026-10-30 | [open](https://github.com/remix-run/remix/issues/12136) |
| 12135 | `remix test` runs `beforeAll` and `afterAll` once per `describe` instead of once per scope |  | — | #12156 | 2026-10-30 | [open](https://github.com/remix-run/remix/issues/12135) |
| 12134 | Stopping a navigation mid-stream leaves client entries with stale props |  | — | — | 2026-10-30 | [open](https://github.com/remix-run/remix/issues/12134) |
| 12093 | @remix-run/headers does not contain Fetch Metadata Request Headers |  | — | #12221 | 2026-10-26 | [open](https://github.com/remix-run/remix/issues/12093) |
| 12091 | Remix Guide: (10) Auth, Sessions, and Security |  | — | — | 2026-10-26 | [open](https://github.com/remix-run/remix/issues/12091) |
| 12089 | Remix Guide: (12) Errors and Cancellation |  | — | — | 2026-10-26 | [open](https://github.com/remix-run/remix/issues/12089) |
| 12088 | Remix Guide: (14) CLI and Tooling |  | — | — | 2026-10-26 | [open](https://github.com/remix-run/remix/issues/12088) |
| 12087 | Remix Guide: (15) Production |  | brookslybrand | #12094 | 2026-10-26 | [open](https://github.com/remix-run/remix/issues/12087) |
| 11974 | assets: compiled .ts/.tsx modules keep their source extension in URLs, so static hosts serve them with a non-J |  | — | — | 2026-10-07 | [open](https://github.com/remix-run/remix/issues/11974) |
| 11878 | Refactor data-schema core around inspectable schema objects |  | mjackson | #11747, #12106 | 2026-12-02 | [open](https://github.com/remix-run/remix/issues/11878) |

## fastapi/fastapi

Profile: Python 4/5, FastAPI 3/5, pytest 3/5  
Snapshot taken 2026-12-17 · 1 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 10370 | 🚀 Roadmap |  | — | — | 2026-06-14 | [open](https://github.com/fastapi/fastapi/issues/10370) |

## encode/httpx

Profile: Python 4/5, FastAPI 3/5, pytest 3/5  
Snapshot taken 2026-12-17 · 40 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 3941 | Six docs anchors point at headings that no longer exist |  | — | #3942, #3947 | 2026-12-16 | [open](https://github.com/encode/httpx/issues/3941) |
| 3905 | CVE-2026-142228: Data Amplification |  | — | #3933, #3935 | 2026-12-14 | [open](https://github.com/encode/httpx/issues/3905) |
| 3899 | Headers.__eq__ raises TypeError for non-iterable operands instead of returning False |  | — | #3900, #3912, #3918, #3928, #3943, #3944 | 2026-12-06 | [open](https://github.com/encode/httpx/issues/3899) |
| 3898 | Headers: looking up a bytes key with in/get/__getitem__ raises AttributeError |  | — | #3900, #3920 | 2026-12-09 | [open](https://github.com/encode/httpx/issues/3898) |
| 3781 | ADD PROXY _DICT SUPPORT into this latest HTTPX |  | — | — | 2026-02-25 | [open](https://github.com/encode/httpx/issues/3781) |
| 3734 | The `create_ssl_context()` call can consume a lot of memory |  | — | — | 2026-02-25 | [open](https://github.com/encode/httpx/issues/3734) |
| 3728 | RuntimeError: Attempted to exit a cancel scope that isn't the current tasks's current cancel scope |  | — | — | 2026-02-25 | [open](https://github.com/encode/httpx/issues/3728) |
| 3713 | Getting SSL: WRONG_VERSION_NUMBER randomly. A restart resolves for a couple of days. |  | — | — | 2026-01-15 | [open](https://github.com/encode/httpx/issues/3713) |
| 3712 | MockTransport doesn't set the elapsed property |  | — | #3742, #3757, #3843, #3846 | 2026-11-17 | [open](https://github.com/encode/httpx/issues/3712) |
| 3708 | test suite hangs after upgrading websockets from 13.1 to 15.0.1 |  | — | — | 2026-02-24 | [open](https://github.com/encode/httpx/issues/3708) |
| 3704 | Asyncio Task Creation Delay in Python 3.12.8 Compared to Python 3.10 |  | — | — | 2026-09-29 | [open](https://github.com/encode/httpx/issues/3704) |
| 3686 | test_write_timeout(trio) is failing on python3.14 |  | — | #3700 | 2025-10-10 | [open](https://github.com/encode/httpx/issues/3686) |
| 3660 | Very slow when sending large amounts of data using httpx.Client Post |  | — | #3661, #3752 | 2025-09-07 | [open](https://github.com/encode/httpx/issues/3660) |
| 3644 | Fix compatibility with Python 3.14 |  | — | — | 2025-10-08 | [open](https://github.com/encode/httpx/issues/3644) |
| 3638 | Identify and close single connection in AsyncClient connection pool. |  | — | — | 2026-01-17 | [open](https://github.com/encode/httpx/issues/3638) |
| 3633 | BUG: RuntimeError: deque mutated during iteration |  | — | #3895 | 2026-11-11 | [open](https://github.com/encode/httpx/issues/3633) |
| 3626 | Timeouts are not applied during socks5 initialization |  | — | — | 2026-10-03 | [open](https://github.com/encode/httpx/issues/3626) |
| 3621 | When the URL contains request parameters and the `params` parameter is set, the request parameters in the URL  |  | — | #3761 | 2025-08-29 | [open](https://github.com/encode/httpx/issues/3621) |
| 3597 | ResourceWarning in test_write_timeout due to Unclosed Async Generator |  | — | #3889 | 2026-11-26 | [open](https://github.com/encode/httpx/issues/3597) |
| 3566 | deque mutated / dictionary changed during iteration | http/2 | — | — | 2026-02-05 | [open](https://github.com/encode/httpx/issues/3566) |
| 3565 | Percent encoding `\|` in paths |  | — | #3906 | 2026-02-13 | [open](https://github.com/encode/httpx/issues/3565) |
| 3471 | Raising incorrect error when passing array to data |  | — | #3758 | 2026-01-01 | [open](https://github.com/encode/httpx/issues/3471) |
| 3422 | timeout not respected with socks5 proxy |  | — | — | 2026-11-08 | [open](https://github.com/encode/httpx/issues/3422) |
| 3400 | Mention header name error message for invalid header encodings |  | — | #3767 | 2026-09-26 | [open](https://github.com/encode/httpx/issues/3400) |
| 3396 | Allow multipart requests without attaching files |  | — | #3397, #3877 | 2026-10-10 | [open](https://github.com/encode/httpx/issues/3396) |
| 3383 | Revisiting custom authentication. | api change | — | — | 2026-09-22 | [open](https://github.com/encode/httpx/issues/3383) |
| 3355 | Improve docstring structuring for code autocompletion. | docs | — | #3864, #3892 | 2026-12-04 | [open](https://github.com/encode/httpx/issues/3355) |
| 3352 | Clean up imports in `__init.py__` | refactor | — | — | 2026-10-15 | [open](https://github.com/encode/httpx/issues/3352) |
| 3334 | Document `Authentication` header is stripped on redirection | docs | — | #3876 | 2026-09-27 | [open](https://github.com/encode/httpx/issues/3334) |
| 3324 | Improve robustness for HTTP/2 | http/2 | — | — | 2026-09-22 | [open](https://github.com/encode/httpx/issues/3324) |
| 3238 | Change default encoding to utf-8 in `normalize_header_key` and `normalize_header_value` functions |  | — | — | 2025-09-12 | [open](https://github.com/encode/httpx/issues/3238) |
| 3221 | Not support "no_proxy" including value of ipv6 prefix style |  | — | #3741, #3916 | 2026-12-09 | [open](https://github.com/encode/httpx/issues/3221) |
| 3215 | Improve async performance. | perf | — | — | 2026-02-25 | [open](https://github.com/encode/httpx/issues/3215) |
| 3145 | Cross reference documentation with mkdocstrings' `objects.inv` | docs | — | #3628 | 2026-10-03 | [open](https://github.com/encode/httpx/issues/3145) |
| 3072 | HTTP 2.0 Throws KeyError rather than the internal exception thrown in the thread | http/2 | — | — | 2025-12-14 | [open](https://github.com/encode/httpx/issues/3072) |
| 2992 | Add option to disable cookie persistence in Client/AsyncClient | enhancement | — | #3065 | 2026-02-10 | [open](https://github.com/encode/httpx/issues/2992) |
| 947 | Version 1.0 | 1.0 proposal | — | #2858, #3052 | 2026-01-25 | [open](https://github.com/encode/httpx/issues/947) |
| 717 | Custom JSON library | question | — | — | 2026-02-05 | [open](https://github.com/encode/httpx/issues/717) |
| 304 | WebSockets support. | enhancement | — | — | 2025-12-04 | [open](https://github.com/encode/httpx/issues/304) |
| 302 | Drop certifi, use system trust store by default | tls+pki | — | #3409, #3510 | 2026-10-26 | [open](https://github.com/encode/httpx/issues/302) |

## prisma/prisma

Profile: TypeScript 4/5, Node.js 3/5, PostgreSQL 3/5, SQL 3/5  
Snapshot taken 2026-12-17 · 40 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 31467 | [Bug]: SQL expression check misses dollar-quoted strings with digits in the tag |  | — | — | 2026-12-17 | [open](https://github.com/prisma/orm/issues/31467) |
| 31466 | [Bug]: Map names with tab or unicode escapes are renamed on schema print round-trip |  | — | — | 2026-12-17 | [open](https://github.com/prisma/orm/issues/31466) |
| 31465 | PostGIS empty geometries decode fine but cannot be encoded back |  | — | — | 2026-12-17 | [open](https://github.com/prisma/orm/issues/31465) |
| 31458 | upsert / create with conflictOn cannot target a partial unique index: ON CONFLICT (cols) is rendered without t |  | — | — | 2026-12-16 | [open](https://github.com/prisma/orm/issues/31458) |
| 31419 | SQLite reset corrupts a database in WAL mode and still reports success |  | — | — | 2026-12-14 | [open](https://github.com/prisma/orm/issues/31419) |
| 31414 | Client 7.10.1: `updateMany` updates some rows twice and `limit` deletes too many rows when a long `in` list is |  | — | — | 2026-12-12 | [open](https://github.com/prisma/orm/issues/31414) |
| 31412 | schema-engine: no way to require TLS 1.3 for PostgreSQL connections |  | — | — | 2026-12-12 | [open](https://github.com/prisma/orm/issues/31412) |
| 31411 | SQLite RedefineTables silently drops custom SQL CHECK constraints and partial indexes from live DB without war |  | — | — | 2026-12-11 | [open](https://github.com/prisma/orm/issues/31411) |
| 31410 | panicked at query-compiler/query-builders/sql-query-builder/src/model_extensions/scalar_field.rs:110:44: inter | bug/1-unconfirmed, kind/bug | — | — | 2026-12-11 | [open](https://github.com/prisma/orm/issues/31410) |
| 31409 | adapter-pg: queries sent to a connection that is already executing one (include in an interactive transaction, |  | — | — | 2026-12-11 | [open](https://github.com/prisma/orm/issues/31409) |
| 31407 | Client 7.10.1: deleteMany with NOT: { id: { in: [...] } } deletes every row when the list is longer than the p |  | — | — | 2026-12-10 | [open](https://github.com/prisma/orm/issues/31407) |
| 31403 | get-platform, fetch-engine and internals bundle outdated brace-expansion, minimatch and tmp copies |  | — | #31405 | 2026-12-13 | [open](https://github.com/prisma/orm/issues/31403) |
| 31402 | Contribute IBM Db2 LUW support to this repository as @prisma/orm-db2 | kind/feature | — | — | 2026-12-08 | [open](https://github.com/prisma/orm/issues/31402) |
| 31398 | feat(query): `distinct` / `distinctOn` on an expression |  | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31398) |
| 31397 | feat(query): filter an include by a column of the outer row |  | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31397) |
| 31396 | feat(query): a refined include of a required to-one relation stays non-null |  | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31396) |
| 31395 | feat(query): filtered aggregates (`FILTER (WHERE ...)`) in `aggregate()` |  | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31395) |
| 31394 | feat(query): order by an aggregate of a to-many relation beyond `count` |  | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31394) |
| 31393 | feat(query): select a to-one relation's field as a column of the parent row |  | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31393) |
| 31392 | feat(query): include a to-many relation as its first row |  | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31392) |
| 31391 | feat(query): a terminal that reads one column as a list of values |  | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31391) |
| 31389 | Client 7.10.1: several non-finite Float values (Infinity, -Infinity, NaN) in one query all take the value of t |  | — | #31390 | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31389) |
| 31384 | `contract emit` and `contractFromJson` are slow on large schemas, mostly in prettier's TypeScript parser and a |  | — | #31385, #31386 | 2026-12-07 | [open](https://github.com/prisma/orm/issues/31384) |
| 31378 | `updateMany` with empty `data` returns a different `count` per database |  | — | — | 2026-12-06 | [open](https://github.com/prisma/orm/issues/31378) |
| 31324 | createMany / createManyAndReturn compile a new plan on every call, and the plan and its compile time grow with |  | — | — | 2026-12-08 | [open](https://github.com/prisma/orm/issues/31324) |
| 31125 | Bump effect to 3.22.1 in @prisma/config (GHSA-7589-6fvf-x4pw) |  | — | — | 2026-12-17 | [open](https://github.com/prisma/orm/issues/31125) |
| 31041 | Prisma 6.19.3: Rust-free adapter-pg exceeds interactive transaction maxWait under pool contention | bug/1-unconfirmed, kind/bug | — | — | 2026-12-09 | [open](https://github.com/prisma/orm/issues/31041) |
| 30782 | MongoDB query builder does not convert string IDs to ObjectId in .match() filters |  | — | — | 2026-12-09 | [open](https://github.com/prisma/orm/issues/30782) |
| 30781 | MongoDB: Base-collection creates skip encoding variant-only ObjectId fields |  | — | — | 2026-12-10 | [open](https://github.com/prisma/orm/issues/30781) |
| 30730 | [v8] Conditional `DO UPDATE … WHERE` for upsert, in the ORM and in the `InsertOnConflict` AST | kind/feature | — | — | 2026-12-15 | [open](https://github.com/prisma/orm/issues/30730) |
| 30645 | Large schemas: `new PrismaClient()` eagerly deserializes the full ParamGraph, so constructor CPU, GC and memor |  | — | — | 2026-12-14 | [open](https://github.com/prisma/orm/issues/30645) |
| 30640 | Since 7.4.0, PostgreSQL migrations are no longer applied atomically (each statement commits on its own) | bug/1-unconfirmed, kind/bug | — | — | 2026-12-15 | [open](https://github.com/prisma/orm/issues/30640) |
| 30434 | Error code scanner cannot see codes without a dot (PSL_*), and does not report stale codes in the reference |  | — | — | 2026-12-10 | [open](https://github.com/prisma/orm/issues/30434) |
| 30295 | Prisma 7.10.0 pins deepmerge-ts 7.1.5 and mysql2 3.15.3, which carry high-severity npm audit advisories |  | — | — | 2026-12-09 | [open](https://github.com/prisma/orm/issues/30295) |
| 30275 | Prisma Postgres pooler stalls a new client’s first query after ~15 minutes idle |  | — | — | 2026-12-09 | [open](https://github.com/prisma/orm/issues/30275) |
| 29762 | $transaction is not atomic on timeout: a statement can commit after the rollback |  | — | #29769, #30650 | 2026-12-17 | [open](https://github.com/prisma/orm/issues/29762) |
| 28732 | [Cloudflare Workers] Promise resolved/rejected from different request context in dispatchBatches() | bug/2-confirmed, kind/bug | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/28732) |
| 25639 | Decimal Precision loss in relational records if "relationJoins" is enabled | bug/1-unconfirmed, kind/bug, topic: postgresql, topic: relationJoins, topic: @db.Decimal | — | — | 2026-12-07 | [open](https://github.com/prisma/orm/issues/25639) |
| 6573 | `findUnique()` batching performance | bug/2-confirmed, kind/bug, topic: performance, tech/engines, topic: findUnique(), topic: batching | — | #31400 | 2026-12-08 | [open](https://github.com/prisma/orm/issues/6573) |
| 1708 | Table Partitioning | kind/feature, topic: schema, topic: database-functionality, topic: mysql, topic: postgresql, topic: partition, | — | — | 2026-12-14 | [open](https://github.com/prisma/orm/issues/1708) |

## vercel/next.js

Profile: TypeScript 4/5, JavaScript 4/5, React 4/5, Next.js 4/5, Node.js 3/5  
Snapshot taken 2026-12-17 · 49 open issues listed (all with a beginner label, plus the 40 most recently updated)

| # | Title | Labels | Assignee | Linked open PR | Updated | Link |
|---|---|---|---|---|---|---|
| 103479 | Turbopack: turbopackLazyDynamicImportsSSR fails for server-side import() owned by pages/_app ("route not found | Turbopack, Pages Router | — | — | 2026-12-17 | [open](https://github.com/vercel/next.js/issues/103479) |
| 103478 | Turbopack returns a stale local export on re-import after a module with a re-export accepts an HMR update | Turbopack | — | — | 2026-12-17 | [open](https://github.com/vercel/next.js/issues/103478) |
| 103463 | Static shell rebuilt after `revalidatePath` keeps the first visitor's CSP nonce |  | — | #103473 | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/103463) |
| 103461 | Back gets stuck after history.pushState followed by router.refresh() | Linking and Navigating, Loading UI and Streaming | — | #102014 | 2026-12-17 | [open](https://github.com/vercel/next.js/issues/103461) |
| 103384 | router.refresh() remounts the page and loses client state after a dynamic param was changed with history.repla | Linking and Navigating, Dynamic Routes | — | #103431 | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/103384) |
| 103366 | Turbopack duplicates shared modules across dynamic imports in development mode | Performance, Turbopack | — | #103458 | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/103366) |
| 103353 | testProxy: identical fetches in one render reach `next.onFetch` only once when the app has a `proxy.ts` | Middleware, Testing | — | #103435 | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/103353) |
| 103324 | useOffline: UI flashes briefly when returning to a frozen/inactive tab |  | — | #103434, #103451 | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/103324) |
| 103292 | `@next/playwright` `instant()` never releases the lock in WebKit | Testing | — | #103293 | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/103292) |
| 103288 | Turbopack: with turbopackServerSideNestedAsyncChunking, async chunk groups multiply with import() nesting dept | Lazy Loading, Performance, Turbopack | — | #103279 | 2026-12-13 | [open](https://github.com/vercel/next.js/issues/103288) |
| 103260 | Adding `experimental.agentUpgrade` by default with an update is a huge violation |  | — | — | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/103260) |
| 103222 | fix: Routing differs in dev mode vs prod mode | Dynamic Routes | icyJoseph | — | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/103222) |
| 103202 | `getNamedRouteRegex` treats params named like `Object.prototype` members (`[constructor]`, `[toString]`) as al | Dynamic Routes | — | #103204 | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/103202) |
| 103000 | document.title is empty between a Server Action's refresh and the arrival of the metadata row (Cache Component | Metadata, Server Actions | — | #103240 | 2026-12-13 | [open](https://github.com/vercel/next.js/issues/103000) |
| 102980 | Image Optimization keeps serving a cached image after the source returns 403 or 404 |  | — | — | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/102980) |
| 102645 | router.push silently does nothing after Back on a rewritten URL | Linking and Navigating | — | #102662, #102665 | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/102645) |
| 102637 | updateTag leaves a stale route entry when a regeneration that started before it finishes after it | Runtime | — | #102661 | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/102637) |
| 101932 | Turbopack: a client module shared by a page and its error/unauthorized boundaries is downloaded once per bound | Performance, Turbopack | — | — | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/101932) |
| 101854 | Route Handlers still drop Content-Length in 16.4.6 and canary; follow-up to #101120. | Route Handlers, Headers | — | #101867 | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/101854) |
| 101720 | RSC client cancellation is reported as a destination-write error in 16.4.6 and 16.5.0-canary.49 | Linking and Navigating, Runtime, Instrumentation, Error Handling, Loading UI and Streaming | — | #101754 | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/101720) |
| 101465 | Route Handler responses lose Content-Encoding in 16.4.5, so self-compressed bodies are sent without it | Route Handlers | — | — | 2026-12-17 | [open](https://github.com/vercel/next.js/issues/101465) |
| 101263 | Turbopack: next/font preloads from global-not-found land on the wrong root layout | Font (next/font), Turbopack, Not Found | — | #102537 | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/101263) |
| 101100 | next/og leaves extra space after kerned words (bundled satori 0.29.0, fixed in satori 0.33.0) | Metadata | — | — | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/101100) |
| 100856 | Malformed Next-Router-State-Tree returns 500 instead of 400 on dynamically-rendered routes | Runtime | — | #100875 | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/100856) |
| 100489 | useTransition stays pending forever when history.pushState lands while a discarded Server Action's refresh is  |  | — | #100502, #102014 | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/100489) |
| 100267 | next dev reloads a page in a loop after a restart with a changed NEXT_PUBLIC_ value (Turbopack dev cache, 16.4 | Turbopack | — | — | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/100267) |
| 99579 | Turbopack: `next build` over a persistent cache from a different compile pipeline is slower and peaks higher t | Performance, Turbopack | — | — | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/99579) |
| 99575 | bun --bun next build prints a bogus "usePathname() outside of <Suspense>" error on routes with fallback params | Runtime | — | #99676 | 2026-12-13 | [open](https://github.com/vercel/next.js/issues/99575) |
| 98732 | Partial Prefetching: generated routes return HTTP 500 on a cold custom-cache miss | Runtime, Dynamic Routes | — | #99161 | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/98732) |
| 98393 | Dynamic client import causes instant validation error in development |  | — | #98401 | 2026-12-12 | [open](https://github.com/vercel/next.js/issues/98393) |
| 97757 | Next `^16.3.0` emit `MaxListenersExceededWarning` | Runtime, Server Actions | — | #97818, #103362 | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/97757) |
| 97337 | Navigation crashes with React #412 on partial RSC payloads |  | — | — | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/97337) |
| 96824 | Windows: build tracing (compiled @vercel/nft) globs the whole user profile when a dependency resolves a home-r | Webpack | — | — | 2026-12-14 | [open](https://github.com/vercel/next.js/issues/96824) |
| 94980 | [Turbopack] Shared library CSS module duplicated & re-ordered after client navigation in dev, breaking cascade | Turbopack | — | — | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/94980) |
| 86785 | Polyfills for unsupported browsers are enabled by default | Webpack, Performance, Turbopack, linear: turbopack | — | #102009 | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/86785) |
| 86664 | Route "/" did not produce a static shell and Next.js was unable to determine a reason. This is a bug in Next.j | create-next-app, Metadata, Cache Components | — | — | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/86664) |
| 85374 | Next.js >=16.0.0: Mismatch in RSC file paths causes 404 errors in static exports on Windows | Output, Linking and Navigating | — | #86948, #92340, #99058 | 2026-12-11 | [open](https://github.com/vercel/next.js/issues/85374) |
| 83459 | Next.js vendors vulnerable cross-spawn@7.0.3 (CVE-2024-21538) in dist/compiled |  | — | #83592 | 2026-12-16 | [open](https://github.com/vercel/next.js/issues/83459) |
| 57392 | Server actions doesn't work with hoisted function declarations | bug, locked | shuding | #102376 | 2026-12-12 | [open](https://github.com/vercel/next.js/issues/57392) |
| 53473 | `@next/next/no-html-link-for-pages` rule does not work with `pageExtensions` | good first issue, Linting | — | #54474, #68099, #80035, #83493, #85102, #85967, #85996, #86915, #86940, #87152, #96268, #96504, #96953, #96993, #97750, #97809, #97909, #97965, #98081, #98115, #98333, #99219, #99640, #100342, #100639, #100729, #102148 | 2026-11-16 | [open](https://github.com/vercel/next.js/issues/53473) |
| 42846 | Parameter on `AppType` is used incorrectly | good first issue, TypeScript | — | #85293, #86935, #90697, #91714, #92763, #94083, #94252, #96067, #97202, #97906, #98315, #98334, #98980, #99641, #102183 | 2026-11-16 | [open](https://github.com/vercel/next.js/issues/42846) |
| 41281 | Inconsistent Error Messaging / Handling in getStaticPaths | good first issue | — | #53307, #87234, #89389, #91976, #91994, #92764, #92991, #93045, #95887, #96436, #97740, #101606 | 2026-11-12 | [open](https://github.com/vercel/next.js/issues/41281) |
| 38863 | POST request succeeds for pages with next dev | good first issue, bug, linear: next | — | #84315, #89568, #92707, #92783, #92989, #93250, #94084, #94242, #94529 | 2026-09-01 | [open](https://github.com/vercel/next.js/issues/38863) |
| 22838 | next/link behavior differs from native anchor when linking to fragment identifier | Linking and Navigating, not stale | — | — | 2026-12-15 | [open](https://github.com/vercel/next.js/issues/22838) |
| 20924 | Misleading "next-head-count is missing" error for invalid head tags | good first issue, Linting, Metadata | — | #87233, #89902, #91794, #92440, #92766, #93793, #93841, #94085, #98117, #102077, #102203 | 2026-09-01 | [open](https://github.com/vercel/next.js/issues/20924) |
| 16660 | Dynamic Routes in Symlinks is not working | good first issue, Linking and Navigating | — | — | 2026-09-01 | [open](https://github.com/vercel/next.js/issues/16660) |
| 14244 | ISG with GIP in _app overrides cache-control of ISG page | good first issue, type: next, Pages Router | lfades | #89518, #95155 | 2026-10-03 | [open](https://github.com/vercel/next.js/issues/14244) |
| 13653 | Scrolling happens when user returns to a page with hash using browser back button | good first issue | — | #65581, #98118, #99280 | 2026-09-01 | [open](https://github.com/vercel/next.js/issues/13653) |
| 10900 | getInitialProps is not running when Router.replace's "href" and "as" contains hash and query params inside "hr | good first issue, Linking and Navigating | — | #85036 | 2026-09-01 | [open](https://github.com/vercel/next.js/issues/10900) |
