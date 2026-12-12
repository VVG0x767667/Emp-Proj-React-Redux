import { configureStore } from '@reduxjs/toolkit'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../services/employeeService.js', () => ({
  fetchUsers: vi.fn(),
  addUser: vi.fn(),
}))

import { fetchUsers, addUser } from '../services/employeeService.js'
import employeeReducer from '../features/employees/employeeSlice.js'
import {
  addEmployee,
  fetchEmployees,
} from '../features/employees/employeeThunks.js'
import { setSearch, setFilters } from '../features/employees/employeeSlice.js'

const makeStore = () => configureStore({ reducer: { employees: employeeReducer } })

beforeEach(() => {
  vi.mocked(fetchUsers).mockReset()
  vi.mocked(addUser).mockReset()
})

describe('fetchEmployees thunk (store integration)', () => {
  it('loads users: idle → loading → succeeded with timestamp + seq', async () => {
    vi.mocked(fetchUsers).mockResolvedValue([{ id: 1 }])
    const store = makeStore()

    await store.dispatch(fetchEmployees(1))

    const s = store.getState().employees
    expect(s.status).toBe('succeeded')
    expect(s.items).toEqual([{ id: 1 }])
    expect(s.lastAppliedSeq).toBe(1)
    expect(typeof s.lastRefreshedAt).toBe('number')
    expect(s.error).toBeNull()
  })

  it('condition guard prevents duplicate concurrent calls (§4)', async () => {
    let resolveFetch
    vi.mocked(fetchUsers).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
    )
    const store = makeStore()

    const first = store.dispatch(fetchEmployees(1))
    const second = store.dispatch(fetchEmployees(2)) // while loading → skipped
    resolveFetch([{ id: 9 }])
    await first
    await second

    expect(fetchUsers).toHaveBeenCalledTimes(1)
    const s = store.getState().employees
    expect(s.status).toBe('succeeded')
    expect(s.items).toEqual([{ id: 9 }])
    expect(s.lastAppliedSeq).toBe(1)
  })

  it('records real API failures with the normalized error shape', async () => {
    vi.mocked(fetchUsers).mockRejectedValue({
      message: 'Server exploded',
      status: 500,
    })
    const store = makeStore()

    await store.dispatch(fetchEmployees(1))

    const s = store.getState().employees
    expect(s.status).toBe('failed')
    expect(s.error).toEqual({ message: 'Server exploded', status: 500 })
  })

  it('GET refresh preserves search/filters/sort (D3, §4)', async () => {
    vi.mocked(fetchUsers).mockResolvedValue([{ id: 1 }])
    const store = makeStore()

    store.dispatch(setSearch('emma'))
    store.dispatch(setFilters({ gender: 'female' }))
    await store.dispatch(fetchEmployees(1))

    const { query, items } = store.getState().employees
    expect(query.search).toBe('emma')
    expect(query.filters).toEqual({ gender: 'female' })
    expect(items).toEqual([{ id: 1 }])
  })

  it('passes the abort signal through to the service', async () => {
    const controller = new AbortController()
    vi.mocked(fetchUsers).mockImplementation(({ signal }) => {
      expect(signal).toBeDefined()
      return Promise.resolve([])
    })
    const store = makeStore()

    await store.dispatch(fetchEmployees(1, { signal: controller.signal }))
    expect(fetchUsers).toHaveBeenCalledOnce()
  })
})

describe('addEmployee thunk (store integration)', () => {
  const payload = {
    firstName: 'John',
    lastName: 'Doe',
    email: 'john.doe@example.com',
  }

  it('appends the created record with a unique client _localId (D9)', async () => {
    vi.mocked(addUser).mockResolvedValue({ id: 209, ...payload })
    const store = makeStore()

    await store.dispatch(addEmployee(payload))
    await store.dispatch(addEmployee(payload))

    const s = store.getState().employees
    expect(s.postStatus).toBe('succeeded')
    expect(s.postError).toBeNull()
    expect(s.addedItems).toHaveLength(2)
    // Server always answers id 209 — client ids must differ.
    expect(s.addedItems[0]._localId).toBeTruthy()
    expect(s.addedItems[0]._localId).not.toBe(s.addedItems[1]._localId)
    // Server fields are preserved, with a client-only identity added.
    expect(s.addedItems[0]).toMatchObject({ id: 209, firstName: 'John' })
  })

  it('sends the exact payload to the service (§5 shape)', async () => {
    vi.mocked(addUser).mockResolvedValue({ id: 209 })
    const store = makeStore()
    const full = {
      firstName: 'John',
      lastName: 'Doe',
      age: 30,
      gender: 'male',
      email: 'john.doe@example.com',
      phone: '1234567890',
      company: { department: 'Engineering' },
    }

    await store.dispatch(addEmployee(full))

    expect(addUser).toHaveBeenCalledWith(full)
  })

  it('records POST failures without touching GET state', async () => {
    vi.mocked(addUser).mockRejectedValue({ message: 'Nope', status: 400 })
    const store = makeStore()

    await store.dispatch(addEmployee(payload))

    const s = store.getState().employees
    expect(s.postStatus).toBe('failed')
    expect(s.postError).toEqual({ message: 'Nope', status: 400 })
    expect(s.status).toBe('idle') // GET state untouched
    expect(s.error).toBeNull()
  })
})
