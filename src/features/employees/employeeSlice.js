/**
 * Employee slice — data + query state (plan §2.3), selectors, and the
 * rejected-action contract from §2.4.
 *
 * Design notes:
 * - `query` is a child of this slice (D3) so a GET refresh never touches
 *   search/filters/sort/pagination (§4 requirement).
 * - All feature selectors are memoized with createSelector: an unmemoized
 *   merge would return a fresh array each call and break React's
 *   snapshot caching (infinite re-render risk on React 18/19).
 */

import { createSelector, createSlice } from '@reduxjs/toolkit'

import { DEPARTMENT_FALLBACK } from '../../utils/constants.js'
import { applyQuery, createInitialQuery, resetQuery } from '../../utils/queryEngine.js'
import { addEmployee, fetchEmployees } from './employeeThunks.js'

/** Client-unique id for POST-created records (D9 — server id is always 209). */
let localCounter = 0
const createLocalId = () => {
  localCounter += 1
  const uuid =
    globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
  return `local-${localCounter}-${uuid}`
}

const initialState = {
  items: [], // latest GET payload (users[])
  addedItems: [], // POST-created records, each with _localId (D9)
  status: 'idle', // idle | loading | succeeded | failed (GET)
  error: null,
  postStatus: 'idle', // idle | loading | succeeded | failed (POST)
  postError: null,
  lastRefreshedAt: null, // epoch ms — §4 sync chip
  lastAppliedSeq: 0, // race guard (§8)
  latestRequestedSeq: 0, // newest seq dispatched — stale-abort detection
  query: createInitialQuery(), // D3 — survives GET refreshes
}

/** Read a normalized { message, status } error off a rejected action. */
const normalizeRejectedError = (action, fallback) => {
  const payload = action.payload
  if (payload && typeof payload === 'object' && typeof payload.message === 'string') {
    return { message: payload.message, status: payload.status ?? null }
  }
  return { message: action.error?.message ?? fallback, status: null }
}

const employeeSlice = createSlice({
  name: 'employees',
  initialState,
  reducers: {
    setSearch(state, action) {
      state.query.search = action.payload
      state.query.page = 1 // results changed — never keep a stale page
    },
    setFilters(state, action) {
      state.query.filters = { ...state.query.filters, ...action.payload }
      state.query.page = 1
    },
    setSort(state, action) {
      state.query.sort = action.payload
    },
    setPage(state, action) {
      state.query.page = action.payload
    },
    setPageSize(state, action) {
      state.query.pageSize = action.payload
    },
    clearFilters(state) {
      state.query = resetQuery(state.query)
    },
    /**
     * Synchronous status reset dispatched by useEmployeePolling's cleanup,
     * alongside the abort. Without it, StrictMode's double-mount deadlocks:
     * the abort rejection is async, so the remount's fetch would still see
     * status='loading' and the condition guard would skip it — leaving the
     * app empty until the next 60s tick. Only resets an in-flight fetch.
     */
    resetFetchStatus(state) {
      if (state.status === 'loading') {
        state.status = 'idle'
        state.error = null
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // ---- GET ----------------------------------------------------------
      .addCase(fetchEmployees.pending, (state, action) => {
        state.status = 'loading'
        state.error = null
        state.latestRequestedSeq = action.meta.arg ?? 0
      })
      .addCase(fetchEmployees.fulfilled, (state, action) => {
        const { seq, users, fetchedAt } = action.payload
        if (seq < state.lastAppliedSeq) return // stale response — race guard (§8)
        state.items = users
        state.lastAppliedSeq = seq
        state.lastRefreshedAt = fetchedAt
        state.status = 'succeeded'
      })
      .addCase(fetchEmployees.rejected, (state, action) => {
        if (action.meta?.condition) return // guard skip — not an error
        // Stale rejection: a newer request already superseded this one
        // (StrictMode remount pattern) — never touch the newer request's
        // loading state.
        const rejectedSeq = action.meta?.arg ?? 0
        if (rejectedSeq < state.latestRequestedSeq) return
        if (action.meta?.aborted) {
          // Unmount/navigation abort: reset so the condition guard can never
          // deadlock future fetches (plan §2.4 audit fix).
          state.status = 'idle'
          state.error = null
          return
        }
        state.status = 'failed'
        state.error = normalizeRejectedError(action, 'Failed to load employees.')
      })
      // ---- POST ---------------------------------------------------------
      .addCase(addEmployee.pending, (state) => {
        state.postStatus = 'loading'
        state.postError = null
      })
      .addCase(addEmployee.fulfilled, (state, action) => {
        // D9: server id is meaningless (always 209) — key on _localId.
        state.addedItems.push({ ...action.payload, _localId: createLocalId() })
        state.postStatus = 'succeeded'
        state.postError = null
      })
      .addCase(addEmployee.rejected, (state, action) => {
        if (action.meta?.aborted) return
        state.postStatus = 'failed'
        state.postError = normalizeRejectedError(
          action,
          'Failed to add employee.',
        )
      })
  },
})

export const {
  setSearch,
  setFilters,
  setSort,
  setPage,
  setPageSize,
  clearFilters,
  resetFetchStatus,
} = employeeSlice.actions

export default employeeSlice.reducer

// ---------------------------------------------------------------------------
// Selectors — all memoized (createSelector) on purpose.
// ---------------------------------------------------------------------------

const selectItems = (state) => state.employees.items
const selectAddedItems = (state) => state.employees.addedItems

export const selectQuery = (state) => state.employees.query
export const selectEmployeesStatus = (state) => state.employees.status
export const selectEmployeesError = (state) => state.employees.error
export const selectLastRefreshedAt = (state) =>
  state.employees.lastRefreshedAt

/**
 * items ∪ addedItems, deduped by `_localId ?? id`, added records winning.
 * Keying added records by _localId (not server id) is what keeps them alive
 * despite every POST returning id 209 (D9).
 */
export const selectAllEmployees = createSelector(
  [selectItems, selectAddedItems],
  (items, addedItems) => {
    const merged = new Map()
    for (const item of items) merged.set(item._localId ?? item.id, item)
    for (const item of addedItems) merged.set(item._localId ?? item.id, item)
    return [...merged.values()]
  },
)

/** Full listing pipeline: search → filter → sort → paginate (with clamping). */
export const selectVisibleEmployees = createSelector(
  [selectAllEmployees, selectQuery],
  (employees, query) => applyQuery(employees, query),
)

/** Stat cards — derived from live data only, never mocked (§10). */
export const selectStats = createSelector([selectAllEmployees], (employees) => {
  const departments = new Set()
  let ageSum = 0
  let ageCount = 0
  for (const employee of employees) {
    const department = employee?.company?.department
    if (department) departments.add(department)
    const age = Number(employee?.age)
    if (Number.isFinite(age)) {
      ageSum += age
      ageCount += 1
    }
  }
  return {
    total: employees.length,
    departments: departments.size,
    avgAge: ageCount > 0 ? Math.round(ageSum / ageCount) : 0,
  }
})

/**
 * Department dropdown/filter options (D10): unique values derived from live
 * data, sorted; curated API-verified fallback only when the store is empty
 * (e.g. direct navigation to /employees/add before any fetch).
 */
export const selectDepartmentOptions = createSelector(
  [selectAllEmployees],
  (employees) => {
    const derived = [
      ...new Set(
        employees.map((e) => e?.company?.department).filter(Boolean),
      ),
    ].sort()
    return derived.length > 0 ? derived : DEPARTMENT_FALLBACK
  },
)