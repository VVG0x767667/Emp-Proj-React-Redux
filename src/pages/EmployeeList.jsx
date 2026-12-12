/**
 * Employee Listing page (spec §3/§4/§7).
 *
 * - Polling lives HERE and only here (useEmployeePolling) — navigating to
 *   /employees/add unmounts this page, which clears the interval and
 *   aborts any in-flight request (§7 + §8 bonuses).
 * - Everything rendered comes from the store via memoized selectors;
 *   every interaction dispatches a query action (D3 — query survives
 *   GET refreshes, so search/filters/sort/pagination persist through
 *   every 60s poll).
 */
import { useDispatch, useSelector } from 'react-redux'

import DataTable from '../components/DataTable/DataTable.jsx'
import SearchBar from '../components/SearchBar/SearchBar.jsx'
import StatCard from '../components/StatCard/StatCard.jsx'
import {
  fetchEmployees,
} from '../features/employees/employeeThunks.js'
import {
  clearFilters,
  selectDepartmentOptions,
  selectEmployeesError,
  selectEmployeesStatus,
  selectLastRefreshedAt,
  selectQuery,
  selectStats,
  selectVisibleEmployees,
  setFilters,
  setPage,
  setPageSize,
  setSearch,
  setSort,
} from '../features/employees/employeeSlice.js'
import { nextFetchSeq, useEmployeePolling } from '../hooks/useEmployeePolling.js'
import { useNow } from '../hooks/useNow.js'
import { formatClockTime, formatRelativeTime } from '../utils/format.js'

export default function EmployeeList() {
  const dispatch = useDispatch()

  // §4 — initial fetch + 60s polling, scoped to this page's lifetime.
  useEmployeePolling()

  const query = useSelector(selectQuery)
  const status = useSelector(selectEmployeesStatus)
  const error = useSelector(selectEmployeesError)
  const lastRefreshedAt = useSelector(selectLastRefreshedAt)
  const { rows, total, page } = useSelector(selectVisibleEmployees)
  const stats = useSelector(selectStats)
  const departmentOptions = useSelector(selectDepartmentOptions)

  // 1s ticker so the "Last Sync" relative time stays fresh.
  const now = useNow()

  const handleRetry = () => {
    dispatch(fetchEmployees(nextFetchSeq()))
  }

  return (
    <div className="page page--list">
      <div className="stats-grid">
        <StatCard
          label="Total Employees"
          value={stats.total}
          hint="live roster"
        />
        <StatCard
          label="Departments"
          value={stats.departments}
          hint="derived from data"
        />
        <StatCard
          label="Average Age"
          value={stats.avgAge}
          hint="years"
        />
        <StatCard
          label="Last Sync"
          value={lastRefreshedAt ? formatRelativeTime(lastRefreshedAt, now) : '—'}
          hint={lastRefreshedAt ? formatClockTime(lastRefreshedAt) : 'awaiting first fetch'}
        />
      </div>

      <div className="list-toolbar">
        <SearchBar
          value={query.search}
          onChange={(search) => dispatch(setSearch(search))}
        />
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => dispatch(clearFilters())}
        >
          Clear filters
        </button>
      </div>

      <DataTable
        rows={rows}
        total={total}
        page={page}
        pageSize={query.pageSize}
        onPageChange={(nextPage) => dispatch(setPage(nextPage))}
        onPageSizeChange={(pageSize) => dispatch(setPageSize(pageSize))}
        sort={query.sort}
        onSortChange={(sort) => dispatch(setSort(sort))}
        filters={query.filters}
        onFilterChange={({ key, value }) =>
          dispatch(setFilters({ [key]: value }))
        }
        status={status}
        error={error}
        onRetry={handleRetry}
        onClearFilters={() => dispatch(clearFilters())}
        departmentOptions={departmentOptions}
      />
    </div>
  )
}