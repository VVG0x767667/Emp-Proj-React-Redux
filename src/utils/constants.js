/**
 * Shared constants — single source of truth for column config, pagination,
 * form options, and timing values. Spec references inline.
 */

/**
 * DataTable column configuration — spec §3 column table.
 *
 * - `key`:        unique column id (also the filter-state key)
 * - `label`:      header text exactly as specified in §3
 * - `path`:       dot path to the value on an employee record
 * - `numeric`:    true → numeric sort/comparison (id, age)
 * - `filterType`: 'text' → case-insensitive substring; 'exact' → whole-value match
 */
export const COLUMNS = [
  { key: 'id', label: 'Employee ID', path: 'id', numeric: true, filterType: 'text' },
  { key: 'firstName', label: 'First Name', path: 'firstName', numeric: false, filterType: 'text' },
  { key: 'lastName', label: 'Last Name', path: 'lastName', numeric: false, filterType: 'text' },
  { key: 'email', label: 'Email', path: 'email', numeric: false, filterType: 'text' },
  { key: 'gender', label: 'Gender', path: 'gender', numeric: false, filterType: 'exact' },
  { key: 'age', label: 'Age', path: 'age', numeric: true, filterType: 'text' },
  { key: 'phone', label: 'Phone', path: 'phone', numeric: false, filterType: 'text' },
  { key: 'department', label: 'Department', path: 'company.department', numeric: false, filterType: 'exact' },
]

/** Rows-per-page choices and default (D18). */
export const PAGE_SIZES = [10, 25, 50]
export const DEFAULT_PAGE_SIZE = 10

/** Gender options — spec §5 dropdown (Male/Female/Other). */
export const GENDERS = ['male', 'female', 'other']

/**
 * Department fallback options (D10).
 *
 * Live-verified against dummyjson.com/users?limit=0 on 2026-12-12
 * (208 records, 12 unique departments). Used ONLY when the store has no
 * records yet (e.g. direct navigation to /employees/add); the real options
 * are always derived from live data at runtime. Deliberately NOT
 * abbreviations like "HR"/"IT" — those would match zero records.
 */
export const DEPARTMENT_FALLBACK = [
  'Accounting',
  'Business Development',
  'Engineering',
  'Human Resources',
  'Legal',
  'Marketing',
  'Product Management',
  'Research and Development',
  'Sales',
  'Services',
  'Support',
  'Training',
]

/** Polling interval — spec §4: every 60 seconds. */
export const POLL_INTERVAL_MS = 60_000

/** Debounce for global search (D17). */
export const SEARCH_DEBOUNCE_MS = 300
