/**
 * Router / shell tests (plan §3, tests-after): both routes render the
 * right page, nav links work, `/` redirects to /employees (D19), and
 * polling only fires while the listing page is mounted (§7).
 *
 * The service layer is mocked (no network); thunks, slice, selectors and
 * the store are real — this exercises the full wiring.
 */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi, beforeEach } from 'vitest'

import App from '../App.jsx'
import employeeReducer from '../features/employees/employeeSlice.js'

vi.mock('../services/employeeService.js', () => ({
  fetchUsers: vi.fn(async () => []),
  addUser: vi.fn(async (user) => ({ ...user, id: 209 })),
}))

import { fetchUsers } from '../services/employeeService.js'

const renderApp = (path) =>
  render(
    <Provider
      store={configureStore({ reducer: { employees: employeeReducer } })}
    >
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </Provider>,
  )

beforeEach(() => {
  fetchUsers.mockClear()
})

describe('routing (spec §7, D19)', () => {
  it('redirects / to /employees', () => {
    renderApp('/')
    // The listing page renders — stats + toolbar are its signature.
    expect(screen.getByText('Total Employees')).toBeInTheDocument()
    expect(
      screen.getByRole('searchbox', { name: /search employees/i }),
    ).toBeInTheDocument()
  })

  it('renders the listing on /employees', () => {
    renderApp('/employees')
    expect(screen.getByText('Total Employees')).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('renders the add-employee form on /employees/add', () => {
    renderApp('/employees/add')
    expect(
      screen.getByRole('heading', { name: 'Add Employee' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/first name/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Employee' })).toBeEnabled()
  })

  it('redirects unknown paths to /employees', () => {
    renderApp('/does-not-exist')
    expect(screen.getByText('Total Employees')).toBeInTheDocument()
  })

  it('navigates between pages via the rail links', async () => {
    renderApp('/employees')

    await userEvent.click(
      screen.getByRole('link', { name: 'Add Employee' }),
    )
    expect(screen.getByLabelText(/first name/i)).toBeInTheDocument()
    // Listing is gone — polling page unmounted.
    expect(screen.queryByText('Total Employees')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Employees' }))
    expect(screen.getByText('Total Employees')).toBeInTheDocument()
  })
})

describe('polling scope (§4/§7)', () => {
  it('fetches once when the listing mounts', async () => {
    renderApp('/employees')
    await waitFor(() => expect(fetchUsers).toHaveBeenCalledTimes(1))
  })

  it('does not fetch when the app opens on the add page', () => {
    renderApp('/employees/add')
    expect(fetchUsers).not.toHaveBeenCalled()
  })
})