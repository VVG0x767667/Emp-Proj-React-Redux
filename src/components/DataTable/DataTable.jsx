import { useId, useState } from 'react'

import { COLUMNS, GENDERS, PAGE_SIZES } from '../../utils/constants.js'
import { getCellValue } from '../../utils/queryEngine.js'
import { SkeletonRows } from '../Loader/Loader.jsx'
import './DataTable.css'

const cap = (value) =>
  value == null ? '' : String(value).charAt(0).toUpperCase() + String(value).slice(1)

const pad2 = (n) => String(n).padStart(2, '0')

function SortIcon({ active, dir }) {
  return (
    <svg
      className={`datatable__sort-icon${
        active ? ' is-active' : ''
      }${active && dir === 'desc' ? ' is-desc' : ''}`}
      width="9"
      height="9"
      viewBox="0 0 10 10"
      aria-hidden="true"
    >
      <path d="M5 1.5 L9 6.5 H1 Z" fill="currentColor" />
    </svg>
  )
}

/**
 * Reusable employee table (spec §3): sortable headers (aria-sort), a
 * toggleable per-column filter row, skeleton loading, empty state with a
 * clear-filters CTA, error banner with Retry, and a pagination footer.
 *
 * Presentational: all state arrives via props, all intent leaves via
 * callbacks (§10 reusability).
 */
export default function DataTable({
  columns = COLUMNS,
  rows = [],
  total = 0,
  page = 1,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  sort = { key: null, dir: 'asc' },
  onSortChange,
  filters = {},
  onFilterChange,
  status = 'idle',
  error = null,
  onRetry,
  onClearFilters,
  departmentOptions = [],
}) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterRowId = useId()

  const isLoading = status === 'loading'
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const handleSort = (column) => {
    if (!onSortChange) return
    if (sort.key === column.key) {
      onSortChange({ key: column.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' })
    } else {
      onSortChange({ key: column.key, dir: 'asc' })
    }
  }

  const renderFilterCell = (column) => {
    const value = filters[column.key] ?? ''
    if (column.key === 'gender') {
      return (
        <select
          className="datatable__filter-control"
          aria-label={`Filter by ${column.label}`}
          value={value}
          onChange={(event) =>
            onFilterChange?.({ key: column.key, value: event.target.value })
          }
        >
          <option value="">All</option>
          {GENDERS.map((gender) => (
            <option key={gender} value={gender}>
              {cap(gender)}
            </option>
          ))}
        </select>
      )
    }
    if (column.key === 'department') {
      return (
        <select
          className="datatable__filter-control"
          aria-label={`Filter by ${column.label}`}
          value={value}
          onChange={(event) =>
            onFilterChange?.({ key: column.key, value: event.target.value })
          }
        >
          <option value="">All</option>
          {departmentOptions.map((department) => (
            <option key={department} value={department}>
              {department}
            </option>
          ))}
        </select>
      )
    }
    return (
      <input
        type="text"
        className="datatable__filter-control"
        aria-label={`Filter by ${column.label}`}
        placeholder="Filter…"
        value={value}
        onChange={(event) =>
          onFilterChange?.({ key: column.key, value: event.target.value })
        }
      />
    )
  }

  const renderCell = (row, column) => {
    const value = getCellValue(row, column)
    const classes = [
      'datatable__cell',
      column.numeric ? 'datatable__cell--numeric' : '',
    ]
      .filter(Boolean)
      .join(' ')

    if (value == null || value === '') {
      return (
        <td key={column.key} className={classes}>
          <span className="datatable__missing">—</span>
        </td>
      )
    }
    return (
      <td key={column.key} className={classes}>
        {column.key === 'gender' ? cap(value) : value}
      </td>
    )
  }

  const showSkeleton = isLoading && rows.length === 0
  const showEmpty = status === 'succeeded' && rows.length === 0

  return (
    <section className="datatable">
      <div className="datatable__toolbar">
        <button
          type="button"
          className="datatable__filters-toggle"
          aria-expanded={filtersOpen}
          aria-controls={filterRowId}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path
              d="M1 2.5 H11 M3 6 H9 M5 9.5 H7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          Filters
        </button>
      </div>

      {status === 'failed' ? (
        <div className="datatable__error" role="alert">
          <svg width="15" height="15" viewBox="0 0 14 14" aria-hidden="true">
            <path
              d="M7 1.5 L13 12.5 H1 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <line x1="7" y1="5.5" x2="7" y2="8.5" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="7" cy="10.6" r="0.9" fill="currentColor" />
          </svg>
          <span className="datatable__error-message">
            {error?.message || 'Could not load employees.'}
          </span>
          {onRetry ? (
            <button type="button" className="datatable__retry" onClick={onRetry}>
              Retry
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="datatable__scroll">
        <table className="datatable__table" aria-busy={isLoading}>
          <caption className="visually-hidden">
            Employee records — sortable, filterable
          </caption>
          <thead>
            <tr>
              {columns.map((column) => {
                const isActive = sort.key === column.key
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      isActive
                        ? sort.dir === 'desc'
                          ? 'descending'
                          : 'ascending'
                        : 'none'
                    }
                    className={column.numeric ? 'datatable__th--numeric' : ''}
                  >
                    <button
                      type="button"
                      className="datatable__sort"
                      onClick={() => handleSort(column)}
                    >
                      {column.label}
                      <SortIcon active={isActive} dir={sort.dir} />
                    </button>
                  </th>
                )
              })}
            </tr>
            {filtersOpen ? (
              <tr className="datatable__filter-row" id={filterRowId}>
                {columns.map((column) => (
                  <td key={column.key} className="datatable__filter-cell">
                    {renderFilterCell(column)}
                  </td>
                ))}
              </tr>
            ) : null}
          </thead>
          <tbody>
            {showSkeleton ? (
              <SkeletonRows rows={Math.min(pageSize, 8)} cols={columns.length} />
            ) : showEmpty ? (
              <tr>
                <td colSpan={columns.length}>
                  <div className="datatable__empty">
                    <svg
                      width="44"
                      height="44"
                      viewBox="0 0 44 44"
                      aria-hidden="true"
                    >
                      <rect
                        x="7"
                        y="5"
                        width="24"
                        height="32"
                        rx="2"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                      <line x1="12" y1="13" x2="25" y2="13" stroke="currentColor" strokeWidth="1.5" />
                      <line x1="12" y1="19" x2="25" y2="19" stroke="currentColor" strokeWidth="1.5" />
                      <line x1="12" y1="25" x2="20" y2="25" stroke="currentColor" strokeWidth="1.5" />
                      <circle cx="31" cy="29" r="7" fill="var(--card, #fcfaf6)" stroke="currentColor" strokeWidth="1.5" />
                      <line x1="36" y1="34" x2="40" y2="38" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <p className="datatable__empty-title">No records match</p>
                    <p className="datatable__empty-hint">
                      Try adjusting your search or filters.
                    </p>
                    {onClearFilters ? (
                      <button
                        type="button"
                        className="datatable__clear"
                        onClick={onClearFilters}
                      >
                        Clear filters
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr className="datatable__row" key={row._localId ?? row.id}>
                  {columns.map((column) => renderCell(row, column))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <footer className="datatable__footer">
        <span className="datatable__page-info">
          Page {pad2(page)} / {pad2(totalPages)}
          <span className="datatable__total"> · {total} records</span>
        </span>
        <div className="datatable__controls">
          <label className="datatable__page-size">
            Rows
            <select
              value={pageSize}
              onChange={(event) =>
                onPageSizeChange?.(Number(event.target.value))
              }
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
          <div className="datatable__pager">
            <button
              type="button"
              className="datatable__pager-button"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => onPageChange?.(page - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="datatable__pager-button"
              aria-label="Next page"
              disabled={page >= totalPages}
              onClick={() => onPageChange?.(page + 1)}
            >
              ›
            </button>
          </div>
        </div>
      </footer>
    </section>
  )
}
