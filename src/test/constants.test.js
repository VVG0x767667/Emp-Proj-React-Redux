import { describe, expect, it } from 'vitest'

import {
  COLUMNS,
  DEFAULT_PAGE_SIZE,
  DEPARTMENT_FALLBACK,
  GENDERS,
  PAGE_SIZES,
} from '../utils/constants.js'

describe('constants — column config (spec §3 table)', () => {
  it('defines exactly the 8 specified columns, in order', () => {
    expect(COLUMNS.map((c) => c.label)).toEqual([
      'Employee ID',
      'First Name',
      'Last Name',
      'Email',
      'Gender',
      'Age',
      'Phone',
      'Department',
    ])
    expect(COLUMNS.map((c) => c.key)).toEqual([
      'id',
      'firstName',
      'lastName',
      'email',
      'gender',
      'age',
      'phone',
      'department',
    ])
  })

  it('marks id and age numeric; the rest text', () => {
    const numeric = COLUMNS.filter((c) => c.numeric).map((c) => c.key)
    expect(numeric).toEqual(['id', 'age'])
  })

  it('points department at the nested company.department path', () => {
    const dept = COLUMNS.find((c) => c.key === 'department')
    expect(dept.path).toBe('company.department')
    expect(dept.filterType).toBe('exact')
  })

  it('marks gender and department as exact-match filters', () => {
    const exact = COLUMNS.filter((c) => c.filterType === 'exact').map((c) => c.key)
    expect(exact.sort()).toEqual(['department', 'gender'])
  })

  it('every column has key, label, path, numeric, filterType', () => {
    for (const col of COLUMNS) {
      expect(typeof col.key).toBe('string')
      expect(typeof col.label).toBe('string')
      expect(typeof col.path).toBe('string')
      expect(typeof col.numeric).toBe('boolean')
      expect(['text', 'exact']).toContain(col.filterType)
    }
  })
})

describe('constants — pagination + form options', () => {
  it('page sizes are 10/25/50 with default 10 (D18)', () => {
    expect(PAGE_SIZES).toEqual([10, 25, 50])
    expect(DEFAULT_PAGE_SIZE).toBe(10)
  })

  it('genders are the spec trio (D12)', () => {
    expect(GENDERS).toEqual(['male', 'female', 'other'])
  })
})

describe('constants — department fallback (D10)', () => {
  it('uses the API-verified department strings, not abbreviations', () => {
    // Verified against live dummyjson data on 2026-12-12 (208 records).
    expect(DEPARTMENT_FALLBACK).toEqual([
      'Accounting',
      'Business Development',
      'Engineering',
      'Human Resources',
      'Legal',
      'Marketing',
      'Product Management',
      'Research and Development',
      'Sales',
      'Services',
      'Support',
      'Training',
    ])
  })
})