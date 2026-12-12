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
const mockTasks = []

const createTask = (seq, { pending = false } = {}) => {
  let resolveTask
  const task = new Promise((resolve) => {
    resolveTask = resolve
  })
  task.abort = vi.fn(() => {
    mockAborts.push(seq)
    resolveTask({ meta: { aborted: true } })
  })
  task.complete = () => resolveTask({ meta: { aborted: false } })
  mockTasks.push(task)
  if (!pending) task.complete()
  return task
}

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
  // must hand an abortable, awaitable task back to the caller.
  mockDispatch.mockImplementation((action) =>
    typeof action?.__seq === 'number'
      ? createTask(action.__seq)
      : action,
  )
  mockAborts.length = 0
  mockTasks.length = 0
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

  it('ticks exactly once per interval after the previous request settles', async () => {
    const { unmount } = renderHook(() => useEmployeePolling(INTERVAL))
    await Promise.resolve()

    // Mid-interval: nothing extra.
    await vi.advanceTimersByTimeAsync(INTERVAL - 1)
    expect(mockDispatch).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1) // crossing the 60s boundary → tick 1
    expect(mockDispatch).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(INTERVAL * 2) // → ticks 2 and 3
    expect(mockDispatch).toHaveBeenCalledTimes(4)
    unmount()
  })

  it('clears the interval, aborts the active request, and resets status on unmount', async () => {
    mockDispatch.mockImplementation((action) =>
      typeof action?.__seq === 'number'
        ? createTask(action.__seq, { pending: true })
        : action,
    )
    const { unmount } = renderHook(() => useEmployeePolling(INTERVAL))
    await vi.advanceTimersByTimeAsync(INTERVAL * 3)
    const callsBeforeUnmount = mockDispatch.mock.calls.length

    unmount()

    // Slow requests survive interval ticks; cleanup must abort the accepted
    // request, not a later condition-rejected tick.
    expect(mockAborts).toEqual([dispatchedSeqs()[0]])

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

  it('keeps the active request handle across later interval ticks', async () => {
    mockDispatch.mockImplementation((action) =>
      typeof action?.__seq === 'number'
        ? createTask(action.__seq, { pending: true })
        : action,
    )
    renderHook(() => useEmployeePolling(INTERVAL))

    // Simulate a GET taking longer than the 60s interval. Poll ticks are
    // skipped while it is active, and cleanup can still abort that task.
    await vi.advanceTimersByTimeAsync(INTERVAL * 3)
    expect(mockDispatch).toHaveBeenCalledTimes(1)
    expect(fetchEmployees).toHaveBeenCalledTimes(1)
    expect(mockTasks).toHaveLength(1)
  })

  it('shares the active task with manual Retry so cleanup can abort it', () => {
    mockDispatch.mockImplementation((action) =>
      typeof action?.__seq === 'number'
        ? createTask(action.__seq, { pending: true })
        : action,
    )
    const { result, unmount } = renderHook(() => useEmployeePolling(INTERVAL))

    const activeTask = result.current()
    expect(result.current()).toBe(activeTask)
    expect(fetchEmployees).toHaveBeenCalledOnce()

    unmount()
    expect(mockAborts).toEqual([dispatchedSeqs()[0]])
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
