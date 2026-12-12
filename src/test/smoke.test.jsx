import { render, screen } from '@testing-library/react'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import App from '../App.jsx'
import employeeReducer from '../features/employees/employeeSlice.js'

vi.mock('../services/employeeService.js', () => ({
  fetchUsers: vi.fn(async () => []),
  addUser: vi.fn(async (user) => ({ ...user, id: 209 })),
}))

describe('toolchain smoke test', () => {
  it('renders the app shell (rail + topbar) through the full stack', () => {
    render(
      <Provider
        store={configureStore({ reducer: { employees: employeeReducer } })}
      >
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </Provider>,
    )

    // Rail wordmark + topbar page title prove the whole chain works:
    // Vite JSX pipeline → React 19 → Router → Redux → pages.
    expect(screen.getByText('Ledger')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Employee Registry' }),
    ).toBeInTheDocument()
  })

  it('runs in a jsdom environment', () => {
    expect(typeof window.getComputedStyle).toBe('function')
    expect(document.readyState).not.toBe('loading')
  })
})