/**
 * useEmployeePolling — tests-FIRST per plan §3 item 5.
 *
 * Covers: initial fetch on mount, 60s ticks, exactly one interval,
 * unmount clears the interval + aborts the in-flight request + resets
 * status, seq continuity across remounts (module-level counter), and the
 * StrictMode double-mount pattern that the synchronous reset exists for.
 */
import { render, renderHook } from '@testing-library/react'
import { createElement, StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// --- mocks (declared before imports; vi.mock is hoisted) ----------------
const mockDispatch = vi.fn()
const mockAborts = []

vi.mock('react-redux', () => ({
  useDispatch: () => mockDispatch,
}))

vi.mock('../features/employees/employeeThunks.js', () => ({
  fetchEmployees: vi.fn((seq) => ({
    __seq: seq,
    abort: vi.fn(() => mockAborts.push(seq)),
  })),
}))

import { useEmployeePolling } from '../hooks/useEmployeePolling.js'
import { fetchEmployees } from '../features/employees/employeeThunks.js'

const INTERVAL = 60_000

/** Seq numbers of FETCH dispatches only, in order (resets have no __seq). */
const dispatchedSeqs = () =>
  mockDispatch.mock.calls
    .map(([action]) => action?.__seq)
    .filter((seq) => typeof seq === 'number')

beforeEach(() => {
  vi.useFakeTimers()
  mockDispatch.mockClear()
  // The hook calls pending?.abort?.() on the dispatched thunk — dispatch
  // must hand the action (our abortable stand-in) back to the caller.
  mockDispatch.mockImplementation((action) => action)
  mockAborts.length = 0
  fetchEmployees.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useEmployeePolling', () => {
  it('dispatches the initial fetch on mount', () => {
    renderHook(() => useEmployeePolling(INTERVAL))

    expect(mockDispatch).toHaveBeenCalledTimes(1)
    const action = mockDispatch.mock.calls[0][0]
    expect(action).toBeInstanceOf(Object)
    expect(typeof action.__seq).toBe('number')
  })

  it('ticks exactly once per interval — no duplicate calls', () => {
    renderHook(() => useEmployeePolling(INTERVAL))

    // Mid-interval: nothing extra.
    vi.advanceTimersByTime(INTERVAL - 1)
    expect(mockDispatch).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1) // crossing the 60s boundary → tick 1
    expect(mockDispatch).toHaveBeenCalledTimes(2)

    vi.advanceTimersByTime(INTERVAL * 2) // → ticks 2 and 3
    expect(mockDispatch).toHaveBeenCalledTimes(4)
  })

  it('clears the interval, aborts the in-flight request, and resets status on unmount', () => {
    const { unmount } = renderHook(() => useEmployeePolling(INTERVAL))
    vi.advanceTimersByTime(INTERVAL) // one tick landed
    const callsBeforeUnmount = mockDispatch.mock.calls.length

    unmount()

    // The last dispatched (in-flight) request was aborted.
    expect(mockAborts.length).toBeGreaterThanOrEqual(1)
    expect(mockAborts[mockAborts.length - 1]).toBe(dispatchedSeqs().at(-1))

    // Exactly one extra dispatch during cleanup: the synchronous
    // resetFetchStatus (the StrictMode deadlock fix).
    expect(mockDispatch).toHaveBeenCalledTimes(callsBeforeUnmount + 1)
    const cleanupAction =
      mockDispatch.mock.calls.at(-1)[0]
    expect(cleanupAction.__seq).toBeUndefined()

    // No further dispatches after cleanup — polling fully stopped.
    vi.advanceTimersByTime(INTERVAL * 5)
    expect(mockDispatch).toHaveBeenCalledTimes(callsBeforeUnmount + 1)
  })

  it('survives a StrictMode double-mount: fetch → reset → fetch (no deadlock)', () => {
    function PollingProbe() {
      useEmployeePolling(INTERVAL)
      return null
    }
    render(
      createElement(StrictMode, null, createElement(PollingProbe)),
    )

    const fetches = dispatchedSeqs()
    // Mount 1 fetched, StrictMode remount fetched again — the synchronous
    // reset in cleanup let the condition guard accept the second fetch.
    expect(fetches).toHaveLength(2)
    expect(fetches[1]).toBeGreaterThan(fetches[0])
    // Only the first (now stale) request was aborted.
    expect(mockAborts).toHaveLength(1)
    expect(mockAborts[0]).toBe(fetches[0])
  })

  it('never overlaps two intervals while a request is pending', () => {
    renderHook(() => useEmployeePolling(INTERVAL))

    // Simulate a slow first request still in flight across several ticks:
    // the hook itself must keep dispatching exactly one call per tick —
    // duplicate prevention is the thunk's condition guard's job, and the
    // hook must not create extra timers.
    vi.advanceTimersByTime(INTERVAL * 3)
    expect(mockDispatch).toHaveBeenCalledTimes(4) // initial + 3 ticks
    expect(fetchEmployees).toHaveBeenCalledTimes(4)
  })

  it('continues the seq counter across remounts (module-level)', () => {
    const first = renderHook(() => useEmployeePolling(INTERVAL))
    vi.advanceTimersByTime(INTERVAL)
    const firstSeqs = [...dispatchedSeqs()]
    first.unmount()

    const second = renderHook(() => useEmployeePolling(INTERVAL))
    const secondSeqs = dispatchedSeqs().slice(firstSeqs.length)

    expect(secondSeqs.length).toBeGreaterThanOrEqual(1)
    for (const seq of secondSeqs) {
      // Fresh responses after remount must never carry a stale seq —
      // the module counter keeps climbing (plan §2.5 audit fix).
      expect(seq).toBeGreaterThan(Math.max(...firstSeqs))
    }
    second.unmount()
  })
})