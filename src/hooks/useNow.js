/**
 * useNow — a 1s ticker for relative timestamps (sync chip, "Last Sync"
 * stat card). Re-renders the consumer once per second; kept isolated in
 * this tiny hook so only the chip/cards re-render, not the table.
 */
import { useEffect, useState } from 'react'

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])

  return now
}

export default useNow