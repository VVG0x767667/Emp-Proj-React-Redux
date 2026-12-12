import { describe, expect, it } from 'vitest'

import employeeReducer, {
  clearFilters,
  selectAllEmployees,
  selectDepartmentOptions,
  selectStats,
  selectVisibleEmployees,
  setFilters,
  setPage,
  setPageSize,
  setSearch,
  setSort,
} from '../features/employees/employeeSlice.js'
import { createInitialQuery } from '../utils/queryEngine.js'
import { DEPARTMENT_FALLBACK } from '../utils/constants.js'
import {
  addEmployee,
  fetchEmployees,
} from '../features/employees/employeeThunks.js'

/** Build a full root state with the employees slice overridden. */
const stateWith = (employeesOverrides = {}) => ({
  employees: {
    items: [],
    addedItems: [],
    status: 'idle',
    error: null,
    postStatus: 'idle',
    postError: null,
    lastRefreshedAt: null,
    lastAppliedSeq: 0,
    query: createInitialQuery(),
    ...employeesOverrides,
  },
})

describe('employeeSlice — initial state (plan §2.3)', () => {
  it('starts with the full managed shape', () => {
    const state = employeeReducer(undefined, { type: '@@init' })
    expect(state).toMatchObject({
      items: [],
      addedItems: [],
      status: 'idle',
      error: null,
      postStatus: 'idle',
      postError: null,
      lastRefreshedAt: null,
      lastAppliedSeq: 0,
      query: createInitialQuery(),
    })
  })
})

describe('employeeSlice — query reducers', () => {
  it('setSearch stores the term and resets page to 1', () => {
    let state = employeeReducer(undefined, { type: '@@init' })
    state = employeeReducer(state, setPage(3))
    state = employeeReducer(state, setSearch('emma'))
    expect(state.query.search).toBe('emma')
    expect(state.query.page).toBe(1)
  })

  it('setFilters merges per-column values and resets page', () => {
    let state = employeeReducer(undefined, { type: '@@init' })
    state = employeeReducer(state, setPage(4))
    state = employeeReducer(state, setFilters({ gender: 'female' }))
    state = employeeReducer(state, setFilters({ department: 'Sales' }))
    expect(state.query.filters).toEqual({ gender: 'female', department: 'Sales' })
    expect(state.query.page).toBe(1)
  })

  it('setSort and setPageSize do not reset the page (clamping handles bounds)', () => {
    let state = employeeReducer(undefined, { type: '@@init' })
    state = employeeReducer(state, setPage(2))
    state = employeeReducer(state, setSort({ key: 'age', dir: 'desc' }))
    expect(state.query.sort).toEqual({ key: 'age', dir: 'desc' })
    expect(state.query.page).toBe(2)
    state = employeeReducer(state, setPageSize(25))
    expect(state.query.pageSize).toBe(25)
    expect(state.query.page).toBe(2)
  })

  it('clearFilters resets search/filters/sort/page but keeps pageSize', () => {
    let state = employeeReducer(undefined, { type: '@@init' })
    state = employeeReducer(state, setPageSize(25))
    state = employeeReducer(state, setSearch('x'))
    state = employeeReducer(state, setFilters({ gender: 'male' }))
    state = employeeReducer(state, clearFilters())
    expect(state.query).toEqual({
      search: '',
      filters: {},
      sort: { key: null, dir: 'asc' },
      page: 1,
      pageSize: 25,
    })
  })
})

describe('employeeSlice — rejected-action contract (§2.4)', () => {
  const loading = () =>
    employeeReducer(undefined, fetchEmployees.pending(null, 'req-1'))

  it('condition-skipped rejection is a no-op (no error flash)', () => {
    const after = employeeReducer(loading(), {
      type: fetchEmployees.rejected.type,
      meta: { condition: true, aborted: false, requestId: 'req-1' },
      payload: undefined,
      error: undefined,
    })
    expect(after.status).toBe('loading')
    expect(after.error).toBeNull()
  })

  it('abort rejection resets status to idle (no deadlock)', () => {
    const after = employeeReducer(loading(), {
      type: fetchEmployees.rejected.type,
      meta: { condition: false, aborted: true, requestId: 'req-1' },
      payload: undefined,
      error: undefined,
    })
    expect(after.status).toBe('idle')
    expect(after.error).toBeNull()
  })

  it('real failure sets failed + normalized error', () => {
    const after = employeeReducer(loading(), {
      type: fetchEmployees.rejected.type,
      meta: { condition: false, aborted: false, requestId: 'req-1' },
      payload: { message: 'Server exploded', status: 500 },
      error: undefined,
    })
    expect(after.status).toBe('failed')
    expect(after.error).toEqual({ message: 'Server exploded', status: 500 })
  })

  it('fulfilled ignores stale seq (race guard) and applies fresh seq', () => {
    const fresh = employeeReducer(loading(), {
      type: fetchEmployees.fulfilled.type,
      payload: { seq: 5, users: [{ id: 1 }], fetchedAt: 1000 },
      meta: { requestId: 'req-1' },
    })
    expect(fresh.items).toEqual([{ id: 1 }])
    expect(fresh.lastAppliedSeq).toBe(5)
    expect(fresh.lastRefreshedAt).toBe(1000)
    expect(fresh.status).toBe('succeeded')

    const stale = employeeReducer(fresh, {
      type: fetchEmployees.fulfilled.type,
      payload: { seq: 2, users: [{ id: 99 }], fetchedAt: 500 },
      meta: { requestId: 'req-0' },
    })
    expect(stale.items).toEqual([{ id: 1 }])
    expect(stale.lastAppliedSeq).toBe(5)
  })

  it('equal seq replays idempotently (>= rule)', () => {
    const once = employeeReducer(loading(), {
      type: fetchEmployees.fulfilled.type,
      payload: { seq: 3, users: [{ id: 1 }], fetchedAt: 1 },
      meta: { requestId: 'req-1' },
    })
    const replay = employeeReducer(once, {
      type: fetchEmployees.fulfilled.type,
      payload: { seq: 3, users: [{ id: 1 }], fetchedAt: 2 },
      meta: { requestId: 'req-1' },
    })
    expect(replay.items).toEqual([{ id: 1 }])
    expect(replay.lastRefreshedAt).toBe(2)
  })
})

describe('employeeSlice — fulfilled POST replay', () => {
  it('uses the action payload id unchanged, keeping reducer output deterministic', () => {
    const action = addEmployee.fulfilled(
      { id: 209, _localId: 'local-fixed-id', firstName: 'John' },
      'request-1',
    )

    const first = employeeReducer(undefined, action)
    const replay = employeeReducer(undefined, action)

    expect(first.addedItems).toEqual([
      { id: 209, _localId: 'local-fixed-id', firstName: 'John' },
    ])
    expect(replay).toEqual(first)
  })
})

describe('employeeSlice — selectors', () => {
  const ITEMS = [
    { id: 1, firstName: 'A', age: 20, company: { department: 'Sales' } },
    { id: 2, firstName: 'B', age: 30, company: { department: 'Engineering' } },
    { id: 3, firstName: 'C', age: 40, company: { department: 'Sales' } },
  ]
  const ADDED = [
    {
      id: 209,
      _localId: 'local-x1',
      firstName: 'D',
      age: 50,
      company: { department: 'Legal' },
    },
  ]

  const fixtureState = (overrides = {}) =>
    stateWith({
      items: ITEMS,
      addedItems: ADDED,
      status: 'succeeded',
      ...overrides,
    })

  it('selectAllEmployees merges items + addedItems', () => {
    const all = selectAllEmployees(fixtureState())
    expect(all).toHaveLength(4)
    expect(all.map((e) => e.firstName)).toEqual(['A', 'B', 'C', 'D'])
  })

  it('dedupes by _localId ?? id — added records survive the id-209 collision', () => {
    // Two added records sharing the server id 209 must BOTH survive
    // (they are keyed by _localId, not server id).
    const state = fixtureState({
      addedItems: [
        { ...ADDED[0], _localId: 'local-1' },
        { ...ADDED[0], _localId: 'local-2', firstName: 'E' },
      ],
    })
    const all = selectAllEmployees(state)
    expect(all).toHaveLength(5)
    expect(all.filter((e) => e.id === 209)).toHaveLength(2)
  })

  it('selectVisibleEmployees runs the query pipeline', () => {
    const state = fixtureState({
      query: {
        ...createInitialQuery(),
        sort: { key: 'age', dir: 'desc' },
        pageSize: 2,
        page: 1,
      },
    })
    const result = selectVisibleEmployees(state)
    expect(result.total).toBe(4)
    expect(result.rows.map((e) => e.age)).toEqual([50, 40])
  })

  it('selectStats derives total, department count and average age', () => {
    const stats = selectStats(fixtureState())
    expect(stats.total).toBe(4)
    expect(stats.departments).toBe(3) // Sales, Engineering, Legal
    expect(stats.avgAge).toBe(35) // (20+30+40+50)/4
  })

  it('selectStats handles an empty roster', () => {
    const stats = selectStats(fixtureState({ items: [], addedItems: [] }))
    expect(stats).toEqual({ total: 0, departments: 0, avgAge: 0 })
  })

  it('selectDepartmentOptions derives sorted unique values from data', () => {
    expect(selectDepartmentOptions(fixtureState())).toEqual([
      'Engineering',
      'Legal',
      'Sales',
    ])
  })

  it('selectDepartmentOptions falls back when the store is empty (D10)', () => {
    expect(selectDepartmentOptions(fixtureState({ items: [], addedItems: [] }))).toEqual(
      DEPARTMENT_FALLBACK,
    )
  })
})
