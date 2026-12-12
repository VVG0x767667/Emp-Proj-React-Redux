/**
 * useEmployeePolling — spec §4 polling mechanism (plan §2.5).
 *
 * Mounted ONLY on the listing page, so polling stops the moment the user
 * navigates away (§7). Contract:
 *  - one fetch immediately on mount;
 *  - exactly one interval thereafter (no duplicate timers);
 *  - every dispatch carries a monotonically increasing `seq` so the
 *    slice can discard stale responses (§8 race guard);
 *  - unmount clears the interval AND aborts the in-flight request —
 *    the thunk's abort contract resets status, so StrictMode's
 *    double-mount and back-navigation can never deadlock the guard.
 *
 * The seq counter is MODULE-level, not per-mount: a per-mount counter
 * would restart at 1 while `lastAppliedSeq` persists in the store, and
 * returning to the page would discard every fresh response.
 */
import { useEffect } from 'react'
import { useDispatch } from 'react-redux'

import { fetchEmployees } from '../features/employees/employeeThunks.js'
import { resetFetchStatus } from '../features/employees/employeeSlice.js'
import { POLL_INTERVAL_MS } from '../utils/constants.js'

let seqCounter = 0

/** Allocate the next monotonic sequence number (shared with manual Retry). */
export function nextFetchSeq() {
  seqCounter += 1
  return seqCounter
}

export function useEmployeePolling(intervalMs = POLL_INTERVAL_MS) {
  const dispatch = useDispatch()

  useEffect(() => {
    let pending = null

    const tick = () => {
      pending = dispatch(fetchEmployees(nextFetchSeq()))
    }

    tick() // initial fetch on page load (§4)
    const id = setInterval(tick, intervalMs) // exactly one interval

    return () => {
      clearInterval(id)
      // Aborting only the last promise is sufficient: the thunk's
      // condition guard guarantees at most one in-flight GET.
      pending?.abort?.()
      // The abort rejection is async — without this synchronous reset,
      // a StrictMode remount (or fast navigate-away-and-back) would still
      // see status='loading' and the condition guard would skip the new
      // fetch, leaving the app empty until the next 60s tick. The slice
      // ignores the stale abort rejection that follows (seq guard).
      dispatch(resetFetchStatus())
    }
  }, [dispatch, intervalMs])
}

export default useEmployeePolling