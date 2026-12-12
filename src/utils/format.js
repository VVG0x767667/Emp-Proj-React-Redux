/**
 * Formatting helpers — timestamps for the sync chip and relative time
 * ("SYNCED 19:48:02 · 12s ago"). Pure; no side effects.
 */

const pad = (n) => String(n).padStart(2, '0')

const toDate = (value) => (value instanceof Date ? value : new Date(value))

/** 24-hour clock, zero-padded: "19:48:02". */
export function formatClockTime(date) {
  const d = toDate(date)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/**
 * Compact relative time for the sync chip.
 * <1s (or clock skew) → "just now"; then "Ns ago", "Nm ago", "Nh ago", "Nd ago".
 */
export function formatRelativeTime(date, now = Date.now()) {
  const diffSeconds = Math.floor((toDate(now) - toDate(date)) / 1000)
  if (diffSeconds < 1) return 'just now'
  if (diffSeconds < 60) return `${diffSeconds}s ago`

  const minutes = Math.floor(diffSeconds / 60)
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  return `${Math.floor(hours / 24)}d ago`
}