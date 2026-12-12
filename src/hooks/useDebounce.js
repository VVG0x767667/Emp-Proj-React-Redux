import { useEffect, useState } from 'react'

/**
 * Returns a value that only "catches up" to `value` after it has stayed
 * stable for `delay` ms (D17 — 300ms debounced global search).
 * Every change to `value` restarts the timer.
 */
export function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}

export default useDebounce