/**
 * Pure query engine — search / filter / sort / paginate / clamp.
 *
 * Every function is pure (no store access, no side effects) so the whole
 * listing pipeline is unit-testable and reusable by memoized selectors.
 * Null-safety throughout: records may be missing fields (e.g. no company).
 */

import { COLUMNS, DEFAULT_PAGE_SIZE } from './constants.js'

/** Resolve a column's value on a record via its dot path. */
export function getCellValue(record, column) {
  if (!record || !column?.path) return undefined
  return column.path
    .split('.')
    .reduce((acc, part) => (acc == null ? undefined : acc[part]), record)
}

const normalize = (value) =>
  value == null ? '' : String(value).trim().toLowerCase()

/**
 * Global search across the 8 displayed fields (spec §3).
 * Case-insensitive substring; numeric fields match via String().
 */
export function searchEmployees(records, search) {
  const needle = String(search ?? '').trim().toLowerCase()
  if (!needle) return [...records]
  return records.filter((record) =>
    COLUMNS.some((column) => {
      const value = getCellValue(record, column)
      return value != null && String(value).toLowerCase().includes(needle)
    }),
  )
}

/**
 * Per-column filters (spec §3). `filters` maps column key → raw input value.
 * 'text' columns: case-insensitive substring. 'exact' columns (gender,
 * department): whole-value match — so "male" never matches "female".
 * Empty filter values are ignored. Unknown keys are ignored.
 */
export function filterEmployees(records, filters = {}) {
  const active = Object.entries(filters).filter(
    ([, value]) => String(value ?? '').trim() !== '',
  )
  if (active.length === 0) return [...records]

  return records.filter((record) =>
    active.every(([key, rawValue]) => {
      const column = COLUMNS.find((c) => c.key === key)
      if (!column) return true
      const needle = normalize(rawValue)
      const value = normalize(getCellValue(record, column))
      return column.filterType === 'exact'
        ? value === needle
        : value.includes(needle)
    }),
  )
}

/**
 * Sorting (spec §3). `sort` = { key, dir: 'asc' | 'desc' }.
 * Numeric columns compare numerically; strings use localeCompare.
 * Missing/null values always sort last, regardless of direction.
 */
export function sortEmployees(records, sort) {
  if (!sort?.key) return [...records]
  const column = COLUMNS.find((c) => c.key === sort.key)
  if (!column) return [...records]

  const dir = sort.dir === 'desc' ? -1 : 1
  return [...records].sort((a, b) => {
    const av = getCellValue(a, column)
    const bv = getCellValue(b, column)
    const aMissing = av == null || av === ''
    const bMissing = bv == null || bv === ''
    if (aMissing || bMissing) {
      if (aMissing && bMissing) return 0
      return aMissing ? 1 : -1 // missing always last
    }
    if (column.numeric) return (Number(av) - Number(bv)) * dir
    return String(av).localeCompare(String(bv)) * dir
  })
}

/** Clamp a page number into [1, lastPage]. */
export function clampPage(total, page, pageSize) {
  const size = pageSize > 0 ? pageSize : DEFAULT_PAGE_SIZE
  const lastPage = Math.max(1, Math.ceil(total / size))
  return Math.min(Math.max(1, Math.floor(page) || 1), lastPage)
}

/** Initial query state — mirrors the slice's `query` sub-state (plan §2.3). */
export function createInitialQuery() {
  return {
    search: '',
    filters: {},
    sort: { key: null, dir: 'asc' },
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
  }
}

/**
 * Reset query to defaults but preserve the chosen page size —
 * used by the "clear filters" action.
 */
export function resetQuery(query) {
  return {
    ...createInitialQuery(),
    pageSize: query?.pageSize ?? DEFAULT_PAGE_SIZE,
  }
}

/**
 * Full listing pipeline: search → filter → sort → paginate (with clamping).
 * Returns `{ rows, total, page }` where `total` is the post-filter count
 * (what pagination math must use) and `page` is the clamped page.
 */
export function applyQuery(records, query) {
  const {
    search = '',
    filters = {},
    sort = null,
    page = 1,
    pageSize = DEFAULT_PAGE_SIZE,
  } = query ?? {}

  let result = searchEmployees(records, search)
  result = filterEmployees(result, filters)
  result = sortEmployees(result, sort)

  const total = result.length
  const safePage = clampPage(total, page, pageSize)
  const start = (safePage - 1) * pageSize
  return {
    rows: result.slice(start, start + pageSize),
    total,
    page: safePage,
  }
}