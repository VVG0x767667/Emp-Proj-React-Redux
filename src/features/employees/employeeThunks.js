/**
 * Employee thunks — all API interaction flows through Redux (§10).
 *
 * fetchEmployees:
 *  - condition guard: skipped while a GET is in flight (§4 no duplicate calls)
 *  - carries a monotonic `seq` so stale responses can be discarded (§8 race guard)
 *  - passes thunkAPI.signal to axios (§8 request cancellation)
 *
 * Rejected-action contract (plan §2.4):
 *  - meta.condition === true  → guard skip; reducer must no-op
 *  - meta.aborted === true    → unmount abort; reducer resets status to 'idle'
 *  - anything else            → real failure; normalized { message, status }
 */

import { createAsyncThunk } from '@reduxjs/toolkit'

import { addUser, fetchUsers } from '../../services/employeeService.js'

export const fetchEmployees = createAsyncThunk(
  'employees/fetch',
  async (seq, { signal, rejectWithValue }) => {
    try {
      const users = await fetchUsers({ signal })
      return { seq, users, fetchedAt: Date.now() }
    } catch (error) {
      if (error?.code === 'ERR_CANCELED' || signal?.aborted) {
        // Re-throw so RTK marks the rejection with meta.aborted = true.
        throw error
      }
      return rejectWithValue({
        message: error?.message ?? 'Failed to load employees.',
        status: error?.status ?? null,
      })
    }
  },
  {
    // §4: never stack a second GET while one is in flight.
    condition: (_seq, { getState }) => getState().employees.status !== 'loading',
  },
)

export const addEmployee = createAsyncThunk(
  'employees/add',
  async (employee, { rejectWithValue }) => {
    try {
      return await addUser(employee)
    } catch (error) {
      return rejectWithValue({
        message: error?.message ?? 'Failed to add employee.',
        status: error?.status ?? null,
      })
    }
  },
)