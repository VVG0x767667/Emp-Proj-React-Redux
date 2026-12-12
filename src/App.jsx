/**
 * App shell — The Ledger layout (plan §2.1): ink-black left rail with the
 * wordmark + nav, paper content area, topbar with page title and the
 * live-sync chip. Routing per spec §7: /employees, /employees/add, and
 * everything else (including `/`) redirects to /employees (D19).
 */
import { useSelector } from 'react-redux'
import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'

import {
  selectEmployeesStatus,
  selectLastRefreshedAt,
} from './features/employees/employeeSlice.js'
import { useNow } from './hooks/useNow.js'
import AddEmployee from './pages/AddEmployee.jsx'
import EmployeeList from './pages/EmployeeList.jsx'
import { formatClockTime, formatRelativeTime } from './utils/format.js'

/**
 * Topbar sync chip — §4 "display the last refreshed timestamp".
 * Mono type, pulsing vermilion dot, relative time ticking every second.
 */
function SyncChip() {
  const lastRefreshedAt = useSelector(selectLastRefreshedAt)
  const status = useSelector(selectEmployeesStatus)
  const now = useNow()

  if (lastRefreshedAt) {
    return (
      <span
        className="sync-chip"
        title="Employees refresh automatically every 60 seconds"
      >
        <span className="sync-chip__dot" aria-hidden="true" />
        <span className="sync-chip__text">
          SYNCED {formatClockTime(lastRefreshedAt)} ·{' '}
          {formatRelativeTime(lastRefreshedAt, now)}
        </span>
      </span>
    )
  }

  if (status === 'loading') {
    return (
      <span className="sync-chip sync-chip--pending">
        <span className="sync-chip__dot" aria-hidden="true" />
        <span className="sync-chip__text">SYNCING…</span>
      </span>
    )
  }

  return null
}

export default function App() {
  const location = useLocation()
  const isAddPage = location.pathname.startsWith('/employees/add')

  const railLinkClass = ({ isActive }) =>
    `app-rail__link${isActive ? ' is-active' : ''}`

  return (
    <div className="app-shell">
      <aside className="app-rail">
        <div className="app-rail__brand">
          <span className="app-rail__wordmark">Ledger</span>
          <span className="app-rail__subtitle">Employee Registry</span>
        </div>

        <nav className="app-rail__nav" aria-label="Primary">
          <NavLink to="/employees" end className={railLinkClass}>
            Employees
          </NavLink>
          <NavLink to="/employees/add" className={railLinkClass}>
            Add Employee
          </NavLink>
        </nav>

        <p className="app-rail__foot">React · Redux Toolkit · Vite</p>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <h1 className="app-topbar__title">
            {isAddPage ? 'Add Employee' : 'Employee Registry'}
          </h1>
          <SyncChip />
        </header>

        <main className="app-content">
          <Routes>
            <Route path="/employees" element={<EmployeeList />} />
            <Route path="/employees/add" element={<AddEmployee />} />
            {/* D19 — `/` and any unknown path land on the listing. */}
            <Route path="*" element={<Navigate to="/employees" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}