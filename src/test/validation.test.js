import { describe, expect, it } from 'vitest'

import { isDuplicateEmail, validateEmployee } from '../utils/validation.js'

const validEmployee = {
  firstName: 'John',
  lastName: 'Doe',
  email: 'john.doe@example.com',
  age: '30',
  gender: 'male',
  phone: '1234567890',
  department: 'Engineering',
}

describe('validation — valid input', () => {
  it('accepts a fully valid record', () => {
    expect(validateEmployee(validEmployee)).toEqual({})
  })

  it('accepts the boundary ages 1 and 120', () => {
    expect(validateEmployee({ ...validEmployee, age: '1' })).toEqual({})
    expect(validateEmployee({ ...validEmployee, age: '120' })).toEqual({})
    expect(validateEmployee({ ...validEmployee, age: 75 })).toEqual({})
  })

  it('is case-insensitive about gender values', () => {
    expect(validateEmployee({ ...validEmployee, gender: 'Female' })).toEqual({})
    expect(validateEmployee({ ...validEmployee, gender: ' OTHER ' })).toEqual({})
  })
})

describe('validation — names (required, trimmed)', () => {
  it('rejects missing/empty/whitespace-only first and last names', () => {
    expect(validateEmployee({ ...validEmployee, firstName: '' })).toHaveProperty(
      'firstName',
    )
    expect(validateEmployee({ ...validEmployee, firstName: '   ' })).toHaveProperty(
      'firstName',
    )
    expect(validateEmployee({ ...validEmployee, lastName: undefined })).toHaveProperty(
      'lastName',
    )
  })
})

describe('validation — email', () => {
  const invalidEmails = [
    '',
    '   ',
    'plainaddress',
    'no-at.example.com',
    '@no-local.com',
    'a b@c.com',
    'trailing@dot.',
  ]
  it.each(invalidEmails)('rejects invalid emails: %j', (email) => {
    expect(validateEmployee({ ...validEmployee, email })).toHaveProperty('email')
  })

  const validEmails = ['john.doe@example.com', 'a@b.co', 'user+tag@sub.domain.org']
  it.each(validEmails)('accepts valid email: %s', (email) => {
    expect(validateEmployee({ ...validEmployee, email })).toEqual({})
  })
})

describe('validation — age (integer, 1–120)', () => {
  it.each(['', '   ', 'abc', '0', '-5', '121', '30.5', 'null'])(
    'rejects invalid age: %j',
    (age) => {
      expect(validateEmployee({ ...validEmployee, age })).toHaveProperty('age')
    },
  )
})

describe('validation — gender / phone / department', () => {
  it.each(['', 'unknown', 'prefer-not'])('rejects invalid gender: %j', (gender) => {
    expect(validateEmployee({ ...validEmployee, gender })).toHaveProperty('gender')
  })

  it('requires a non-empty phone (no format rule per spec)', () => {
    expect(validateEmployee({ ...validEmployee, phone: '' })).toHaveProperty('phone')
    expect(validateEmployee({ ...validEmployee, phone: '   ' })).toHaveProperty('phone')
    expect(validateEmployee({ ...validEmployee, phone: 'not-a-phone!!' })).toEqual({})
  })

  it('requires a department', () => {
    expect(validateEmployee({ ...validEmployee, department: '' })).toHaveProperty(
      'department',
    )
  })

  it('reports every broken field at once', () => {
    const errors = validateEmployee({
      firstName: '',
      lastName: 'Doe',
      email: 'nope',
      age: '999',
      gender: 'x',
      phone: '',
      department: '',
    })
    expect(Object.keys(errors).sort()).toEqual([
      'age',
      'department',
      'email',
      'firstName',
      'gender',
      'phone',
    ])
  })

  it('handles a completely empty form', () => {
    const errors = validateEmployee({})
    expect(Object.keys(errors)).toHaveLength(7)
  })
})

describe('validation — duplicate email guard (D13)', () => {
  const existing = [
    { email: 'John.Doe@Example.com' },
    { email: 'jane@example.com' },
  ]

  it('detects duplicates case-insensitively, ignoring whitespace', () => {
    expect(isDuplicateEmail('john.doe@example.com', existing)).toBe(true)
    expect(isDuplicateEmail('  JOHN.DOE@EXAMPLE.COM ', existing)).toBe(true)
  })

  it('allows unseen emails', () => {
    expect(isDuplicateEmail('new@example.com', existing)).toBe(false)
  })

  it('is false for empty email or empty roster', () => {
    expect(isDuplicateEmail('', existing)).toBe(false)
    expect(isDuplicateEmail('any@example.com', [])).toBe(false)
  })

  it('survives records with missing email fields', () => {
    expect(isDuplicateEmail('x@y.com', [{}, { email: null }])).toBe(false)
  })
})