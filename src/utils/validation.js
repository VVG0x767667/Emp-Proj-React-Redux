/**
 * Form validation — spec §5 field rules, made concrete by D12/D13.
 *
 * Pure functions only: the form owns state, this module owns rules.
 * Returns an errors object keyed by field (empty object = valid), so the
 * UI can render every broken field at once.
 */

import { GENDERS } from './constants.js'

/** Pragmatic email shape (local@domain.tld); no exotic RFC edge cases. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const MIN_AGE = 1
const MAX_AGE = 120

/**
 * Validate Add-Employee form values.
 * Accepts strings (form input) or numbers (age); trims everything.
 * @returns {{ [field: string]: string }} field → message; {} when valid.
 */
export function validateEmployee(values = {}) {
  const errors = {}
  const text = (v) => String(v ?? '').trim()

  const firstName = text(values.firstName)
  if (!firstName) errors.firstName = 'First name is required.'

  const lastName = text(values.lastName)
  if (!lastName) errors.lastName = 'Last name is required.'

  const email = text(values.email)
  if (!email) {
    errors.email = 'Email is required.'
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.'
  }

  const ageRaw = text(values.age)
  if (!ageRaw) {
    errors.age = 'Age is required.'
  } else {
    const age = Number(ageRaw)
    if (!Number.isInteger(age) || age < MIN_AGE || age > MAX_AGE) {
      errors.age = `Age must be a whole number between ${MIN_AGE} and ${MAX_AGE}.`
    }
  }

  const gender = text(values.gender).toLowerCase()
  if (!GENDERS.includes(gender)) {
    errors.gender = 'Select a gender.'
  }

  const phone = text(values.phone)
  if (!phone) errors.phone = 'Phone number is required.'

  const department = text(values.department)
  if (!department) errors.department = 'Department is required.'

  return errors
}

/**
 * Duplicate-submission guard (spec §8 bonus, D13).
 * Case-insensitive, whitespace-tolerant check of an email against the
 * merged employee roster (GET records + locally added records).
 */
export function isDuplicateEmail(email, employees = []) {
  const needle = String(email ?? '').trim().toLowerCase()
  if (!needle) return false
  return employees.some(
    (employee) =>
      String(employee?.email ?? '').trim().toLowerCase() === needle,
  )
}