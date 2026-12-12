/**
 * Redux store — single source of truth for the whole app (§6).
 * P5 wires this into <Provider> in index.js.
 */

import { configureStore } from '@reduxjs/toolkit'

import employeeReducer from '../features/employees/employeeSlice.js'

export const store = configureStore({
  reducer: {
    employees: employeeReducer,
  },
})