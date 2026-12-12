# Ledger · Employee Registry

A production-style **Employee Management Dashboard** built with React 19, Redux
Toolkit, React Router, and Vite — styled as a printed ledger ("The Ledger"
design direction: warm paper, ink typography, vermilion accents).

Data comes live from the [DummyJSON](https://dummyjson.com) API: a paginated
employee listing with debounced search, per-column filters, sorting,
pagination, a 60-second polling refresh, an add-employee form with inline
validation, toasts, and a responsive layout down to phone widths.

| Employee listing (desktop) | Add employee (desktop) |
| --- | --- |
| ![Employee listing — desktop](screenshots/employee-listing-desktop.png) | ![Add employee — desktop](screenshots/add-employee-desktop.png) |
| Employee listing (mobile) | Add employee (mobile) |
| ![Employee listing — mobile](screenshots/employee-listing-mobile.png) | ![Add employee — mobile](screenshots/add-employee-mobile.png) |

---

## Table of contents

1. [Tech stack](#tech-stack)
2. [Setup & scripts](#setup--scripts)
3. [Project structure](#project-structure)
4. [Architecture](#architecture)
5. [Redux store structure](#redux-store-structure)
6. [Polling implementation](#polling-implementation)
7. [Data flow: one query end-to-end](#data-flow-one-query-end-to-end)
8. [Key design decisions](#key-design-decisions)
9. [Bonus features (§8 of the brief)](#bonus-features-)
10. [Scaling to 100k+ records](#scaling-to-100k-records)
11. [DummyJSON API notes](#dummyjson-api-notes)
12. [Testing](#testing)
13. [Accessibility](#accessibility)

---

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Build | **Vite 8** | Instant dev server, zero-config React plugin |
| UI | **React 19** (function components + hooks only) | Spec requirement |
| State | **Redux Toolkit 2** (`createSlice`, `createAsyncThunk`) | Spec requirement — all API state flows through Redux |
| Data fetching | **Axios** (instance + interceptors) | Spec requirement |
| Routing | **React Router 7** | `/employees`, `/employees/add`, redirect for `/` |
| Tests | **Vitest + React Testing Library + user-event** (jsdom) | 160 tests, TDD-hybrid |
| Lint | ESLint (flat config, `eslint-plugin-react-hooks`) | Clean lint gate |
| Styling | Plain CSS with design tokens (no UI library, per spec) | "The Ledger" design system |

## Setup & scripts

Requires **Node.js 20+**.

```bash
npm install        # install dependencies
npm run dev        # start dev server → http://localhost:5173
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the Vitest suite once (160 tests) |
| `npm run test:watch` | Watch mode |
| `npm run lint` | ESLint |

No environment variables or backend needed — the app talks to the public
DummyJSON API.

## Project structure

```
src/
├── app/
│   └── store.js                 # Redux store (configureStore)
├── components/                  # Reusable, presentational (no data fetching)
│   ├── ConfirmDialog/           # Focus-trapped modal (manual Reset)
│   ├── DataTable/               # Sorting, per-column filters, pagination,
│   │                            #   skeleton/empty states — the workhorse
│   ├── Loader/                  # Spinner + overlay loader
│   ├── SearchBar/               # Debounced global search input
│   ├── StatCard/                # KPI card (stats strip)
│   ├── Toast/ + ToastStack/     # Notification system (custom, no library)
├── features/
│   └── employees/
│       ├── employeeSlice.js     # State shape, reducers, selectors
│       └── employeeThunks.js    # fetchEmployees / addEmployee (createAsyncThunk)
├── hooks/
│   ├── useDebounce.js           # Debounced value (300 ms search)
│   ├── useEmployeePolling.js    # 60 s refresh w/ race guards
│   └── useNow.js                # Ticking clock for the "last synced" chip
├── pages/
│   ├── EmployeeList.jsx         # Listing page (stats + toolbar + table)
│   └── AddEmployee.jsx          # Controlled form + inline validation
├── services/
│   └── employeeService.js       # Axios instance + API calls (single fetch path)
├── styles/
│   ├── tokens.css               # Design tokens (colors, type, geometry)
│   ├── global.css               # Reset, base, focus styles, reduced motion
│   └── layout.css               # App shell, pages, forms, responsive rules
├── utils/
│   ├── constants.js             # Endpoints, page sizes, fallbacks
│   ├── queryEngine.js           # Pure search→filter→sort→paginate pipeline
│   ├── validation.js            # Pure form validators
│   └── format.js                # Display formatting helpers
└── test/                        # 160 Vitest tests (utils, logic, components, pages)
```

**Layering rule:** pages compose components; components never fetch; thunks
own all API interaction; pure logic (query engine, validation) lives in
`utils/` with zero React dependencies, which is why it's exhaustively
unit-tested.

## Architecture

```
User input (search / filter / sort / page)
   → Redux slice (query state, synchronous)
   → selector: applyQuery(items, addedItems, query)   ← pure, memoized
   → rendered table rows
```

Two distinct data paths:

1. **Listing data** — `fetchEmployees` thunk GETs
   `/users?limit=0` once per refresh; the whole dataset is cached in Redux and
   all search/filter/sort/pagination happens **client-side** through the pure
   `queryEngine` pipeline. This keeps every interaction instant and makes the
   query logic trivially testable.
2. **Create data** — `addEmployee` thunk POSTs the form record. DummyJSON
   doesn't persist or return real records (every POST answers with `id: 209`),
   so the created record is merged into a separate `addedItems` slice with a
   local id and appears in the table immediately — surviving polls, without
   pretending the server persisted it (decision D9).

## Redux store structure

```js
{
  employees: {
    // --- listing data ---
    items: [],               // latest GET payload (users[]) — the source dataset
    addedItems: [],          // POST-created records with _localId (D9: the API
                             //   returns the same id 209 for every POST, so
                             //   created rows are tracked separately and
                             //   merged into the view — never duplicated)

    // --- GET lifecycle ---
    status: 'idle' | 'loading' | 'succeeded' | 'failed',
    error: null | { message, status },   // normalized error shape

    // --- POST lifecycle (separate from GET so a failed add never blanks the table) ---
    postStatus: 'idle' | 'loading' | 'succeeded' | 'failed',
    postError: null | { message, status },

    // --- sync metadata ---
    lastRefreshedAt: null,   // epoch ms — drives the "Last synced HH:MM:SS" chip

    // --- race guards (see Polling below) ---
    lastAppliedSeq: 0,       // seq of the newest response actually applied
    latestRequestedSeq: 0,   // seq of the newest request dispatched

    // --- query state (D3: lives in Redux, survives refreshes) ---
    query: {
      search: '',                       // debounced global search string
      filters: {},                      // { columnName: value }
      sort: { key: null, dir: 'asc' },  // active sort column + direction
      page: 1,
      pageSize: 10,                     // user-selectable: 10 / 25 / 50
    },
  },
}
```

**Why the query lives in Redux (D3):** query state is shared between the
toolbar, the table's filter row, and the pagination controls, and it must
survive polling refreshes and route changes. Keeping it in the store makes it
inspectable in devtools and avoids prop-drilling or URL-sync complexity for an
assignment of this scope.

Selectors are memoized with `createSelector`; the derived view
(`visibleRows`, stats, department options) is recomputed only when
`items`/`addedItems`/`query` actually change.

## Polling implementation

Spec §4: *auto-refresh the listing every 60 seconds.*

`useEmployeePolling` (mounted only by `EmployeeList.jsx`) runs a
`setInterval(POLL_INTERVAL_MS = 60_000)` that dispatches `fetchEmployees()`.
If a request is still in flight at the next tick, that tick is skipped; the
hook retains the original abortable task until it settles or the page unmounts.
Three correctness problems needed solving, and the tests pin each one:

1. **Poll vs. manual refresh overlap.** A poll can fire while the user's own
   refresh is in flight. Every dispatch carries a monotonically increasing
   `seq` (module-level counter); a fulfilled response is only applied if its
   seq is newer than `lastAppliedSeq`. Stale responses are dropped, so a
   slow request can never clobber a newer one.
2. **Stale aborts.** When a *newer* request starts, an older in-flight request
   is aborted (`AbortController` per fetch). The abort path checks
   `latestRequestedSeq` before resetting fetch status, so an abort caused by
   a newer request can't stomp the newer request's loading state — the classic
   StrictMode double-mount deadlock (found live in dev, regression-tested).
3. **Unmount cleanup.** The interval is cleared and in-flight work unwound on
   unmount; hook tests use fake timers to assert exact 60 s cadence and
   cleanup without real waiting.

The Retry button uses the same in-flight task handle as polling, so navigating
away also cancels a manually retried GET. The UI never blocks on polling:
refreshes happen in the background, the table
keeps showing data, and the sync chip updates `lastRefreshedAt` only on
success. A failed poll sets `error` and surfaces the error banner with a
**Retry** action — it never blanks the table.

## Data flow: one query end-to-end

Example — user types "emma" in search:

1. `SearchBar` calls `useDebounce(value, 300)` → after 300 ms of quiet, the
   page dispatches `setSearch('emma')`.
2. The slice updates `query` (page resets to 1) — no network call; the data
   is already local.
3. Memoized selector runs `applyQuery(items + addedItems, query)`:
   **search** (case-insensitive across name/email/department) →
   **filters** (per-column equality/partial match) →
   **sort** (active column + direction) →
   **paginate** (slice + page clamp).
4. The table renders the new rows; pagination math uses the post-filter total.

Every stage of that pipeline is a pure function in `utils/queryEngine.js`
with dedicated tests — including edge cases like empty results, page clamping
after data shrinks, and reset-vs-keep-page-size semantics.

## Key design decisions

The full decision log (D1–D19) covers stack choices, data strategy, and UX
behavior. Highlights:

- **D2 — Custom `DataTable`, no library.** The table needs per-column filter
  inputs, a filter-row toggle, skeleton loading, and an empty state. Owning
  the component kept the Ledger design intact and made every behavior
  testable.
- **D3 — Query state in Redux** (explained above).
- **D9 — `addedItems` + `_localId`.** DummyJSON answers every POST with
  `id: 209` and doesn't persist. Rather than faking persistence or losing the
  user's row, created records are kept in their own array, merged into the
  view, and deduplicated. The thunk generates `_localId` before dispatching
  fulfilled, keeping the reducer deterministic. This is honest about the API's
  limits and survives polls.
- **D11 — Reset flow.** Clearing filters is instant; the destructive
  "Reset" (clears everything incl. page size) goes through a focus-trapped
  `ConfirmDialog`.
- **D14 — "The Ledger" design system.** Warm paper `#F6F3EC`, ink `#191713`,
  vermilion `#D63A1F`; Fraunces / Archivo / IBM Plex Mono; 4 px radii;
  staggered entrance reveals; AA-verified contrast (a dedicated `--accent-text`
  token exists because vermilion-as-text measured 4.23:1 on paper — swapped
  for a darker `#cc3519` at 4.63:1 while keeping the brighter vermilion for
  graphics/borders where the 3:1 threshold applies).
- **D17 — 300 ms debounce** on search: fast enough to feel instant, slow
  enough that typing "emma" produces one query, not five.
- **D18 — Page sizes 10/25/50, default 10** — readable rows first.

## Bonus features (§8 of the brief)

| # | Feature | Where |
| --- | --- | --- |
| 1 | Debounced search (300 ms) | `SearchBar` + `useDebounce` |
| 2 | Per-column filters with toggleable filter row | `DataTable` |
| 3 | Multi-state sorting (asc/desc/none per column) | `DataTable` + `queryEngine` |
| 4 | Pagination with page-size selector | `DataTable` footer |
| 5 | Auto-refresh polling (60 s) + last-synced chip | `useEmployeePolling` |
| 6 | Loading skeletons (table) + spinner (actions) | `DataTable`, `Loader` |
| 7 | Empty states with guidance art + CTA | `DataTable` |
| 8 | Error states with Retry (GET) / inline errors (POST) | banner + `AddEmployee` |
| 9 | Toast notifications + confirm dialog | `ToastStack`, `ConfirmDialog` |
| 10 | 100k-scale answer | below |
|  | Responsive layout (1280/1100/768/480 breakpoints) | `layout.css` |
|  | Reduced-motion support | `global.css` |
|  | Keyboard navigation + focus management | global focus styles, dialog trap |

## Scaling to 100k+ records

The current client-side model (fetch all, filter locally) is right for 208
records and wrong for 100k+. The evolution path:

1. **Server-driven paging** — the API already supports `limit`/`skip`; the
   client would request only the visible page (`limit=25&skip=75`) instead of
   the whole set. For very large offsets, **cursor pagination**
   (`?search=...&cursor=...`) avoids the O(offset) scan.
2. **Server-driven search/filter/sort** — move `q`, `filters`, `sort` params
   into the request; the client sends the query instead of computing it. The
   `queryEngine` pipeline stays as the pure spec of *what* the server should
   do.
3. **Debounce + cancellation** — keep the 300 ms debounce, and use
   `AbortController` (already in the thunks) so each new keystroke cancels the
   previous in-flight request; the existing seq guard already discards
   out-of-order responses.
4. **Virtualized rows** — render only the visible window (react-virtuoso or
   similar) so DOM size stays constant regardless of page size.
5. **Caching** — normalize by id and cache responses (RTK Query or a small
   cache layer) so navigating back to a filter set doesn't refetch.
6. **Push updates** — replace polling with SSE/WebSocket for the live feed;
   the slice's `seq` guard generalizes to any transport.

The architecture here (pure query pipeline, seq race guards, thunk-per-action)
was deliberately chosen so each of those swaps is localized.

## DummyJSON API notes

- Base: `https://dummyjson.com`, endpoint `/users?limit=0` returns all 208
  records in one payload (fetched once, then cached + polled).
- **Every POST returns `id: 209`** and nothing is persisted — the app tracks
  created records itself (D9) rather than pretending otherwise.
- Rate limits are generous; the 60 s poll is well within them.

## Testing

**160 tests, 15 suites** — Vitest + React Testing Library, run with
`npm test`. Coverage strategy (TDD-hybrid):

- **Pure logic first** (`queryEngine`, `validation`, `format`, `constants`):
  exhaustive unit tests including edge cases (empty inputs, page clamping,
  boundary ages, email shape).
- **Async layer**: thunks tested with mocked service (fulfilled/rejected/
  aborted paths), slice reducers tested per action, race-guard behavior
  (stale seq dropped, stale abort doesn't reset status).
- **Components**: user-event driven — sorting clicks, filter typing, dialog
  focus trap, toast lifecycle, table skeleton/empty/error states.
- **Pages/router**: redirect behavior, search→filter→paginate flow, add-form
  validation + submit, polling hook cadence with fake timers.

## Accessibility

- All interactive elements have visible focus indicators (global
  `:focus-visible` accent outline; no `outline: none` overrides).
- The confirm dialog traps focus, closes on Esc, and returns focus to the
  trigger.
- Table sort buttons expose `aria-sort`; filter inputs are labelled; the sync
  chip and toasts use live-region-friendly text.
- Color pairs pass WCAG AA (verified programmatically; see D14).
- `prefers-reduced-motion` disables entrance animations and reveals.

---

*Built as the Rashmi React assignment. Source excludes `node_modules/` and
`dist/` via `.gitignore`.*
