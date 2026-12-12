import { describe, expect, it } from 'vitest'

import { formatClockTime, formatRelativeTime } from '../utils/format.js'

describe('formatClockTime', () => {
  it('renders 24-hour HH:MM:SS with zero padding', () => {
    const d = new Date(2026, 11, 12, 19, 5, 2) // local time
    expect(formatClockTime(d)).toBe('19:05:02')
  })

  it('pads midnight and noon correctly', () => {
    expect(formatClockTime(new Date(2026, 0, 1, 0, 0, 0))).toBe('00:00:00')
    expect(formatClockTime(new Date(2026, 0, 1, 12, 30, 45))).toBe('12:30:45')
  })
})

describe('formatRelativeTime', () => {
  const base = new Date('2026-12-12T12:00:00')

  it('says "just now" for <1s and for clock skew (future dates)', () => {
    expect(formatRelativeTime(base, base)).toBe('just now')
    expect(
      formatRelativeTime(new Date(base.getTime() + 5000), base),
    ).toBe('just now')
  })

  it('renders seconds below a minute', () => {
    expect(
      formatRelativeTime(new Date(base.getTime() - 12_000), base),
    ).toBe('12s ago')
    expect(
      formatRelativeTime(new Date(base.getTime() - 59_000), base),
    ).toBe('59s ago')
  })

  it('renders whole minutes below an hour', () => {
    expect(
      formatRelativeTime(new Date(base.getTime() - 60_000), base),
    ).toBe('1m ago')
    expect(
      formatRelativeTime(new Date(base.getTime() - 90_000), base),
    ).toBe('1m ago')
  })

  it('renders hours below a day', () => {
    expect(
      formatRelativeTime(new Date(base.getTime() - 3_600_000), base),
    ).toBe('1h ago')
    expect(
      formatRelativeTime(new Date(base.getTime() - 5 * 3_600_000), base),
    ).toBe('5h ago')
  })

  it('renders days beyond that', () => {
    expect(
      formatRelativeTime(new Date(base.getTime() - 26 * 3_600_000), base),
    ).toBe('1d ago')
  })

  it('accepts ISO strings and Date instances interchangeably', () => {
    const now = new Date('2026-12-12T12:00:00.000Z')
    expect(formatRelativeTime('2026-12-12T11:59:48.000Z', now)).toBe('12s ago')
    expect(
      formatRelativeTime(new Date('2026-12-12T11:59:48.000Z'), now.toISOString()),
    ).toBe('12s ago')
  })
})