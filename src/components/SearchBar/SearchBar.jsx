import { useEffect, useRef, useState } from 'react'

import { useDebounce } from '../../hooks/useDebounce.js'
import { SEARCH_DEBOUNCE_MS } from '../../utils/constants.js'
import './SearchBar.css'

/**
 * Debounced global-search input (D17 — 300ms).
 * Presentational: owns the instant-typing text, reports the settled value
 * upward through `onChange(debouncedValue)`. Adopts external resets
 * (e.g. "Clear filters") without waiting out the debounce.
 */
export default function SearchBar({
  value = '',
  onChange,
  placeholder = 'Search employees…',
  delay = SEARCH_DEBOUNCE_MS,
  label = 'Search employees',
}) {
  const [text, setText] = useState(value)
  const debounced = useDebounce(text, delay)
  // Last value that came from the parent — used to tell "user typed"
  // apart from "parent echoed/reset".
  const lastExternal = useRef(value)
  // Keep the latest callback in a ref: the emit effect below must run ONLY
  // when `debounced` changes. Depending on `onChange` directly re-ran it on
  // every parent re-render (inline arrows; EmployeeList also re-renders each
  // second via useNow), which re-emitted a stale `debounced` value right
  // after an external reset — resurrecting a search the user had cleared.
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  // Adopt external changes (clear-filters, route reset) immediately.
  useEffect(() => {
    if (value !== lastExternal.current) {
      lastExternal.current = value
      setText(value)
    }
  }, [value])

  // Emit the settled value upward whenever it differs from what the parent
  // last gave us.
  useEffect(() => {
    if (debounced !== lastExternal.current) {
      onChangeRef.current?.(debounced)
    }
  }, [debounced])

  return (
    <div className="search-bar">
      <svg
        className="search-bar__icon"
        width="15"
        height="15"
        viewBox="0 0 15 15"
        aria-hidden="true"
      >
        <circle
          cx="6.5"
          cy="6.5"
          r="4.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="10"
          y1="10"
          x2="13.5"
          y2="13.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <input
        type="search"
        className="search-bar__input"
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(event) => setText(event.target.value)}
        autoComplete="off"
      />
    </div>
  )
}