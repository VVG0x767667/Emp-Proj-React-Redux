import { describe, expect, it } from 'vitest'

import {
  applyQuery,
  clampPage,
  createInitialQuery,
  filterEmployees,
  resetQuery,
  searchEmployees,
  sortEmployees,
} from '../utils/queryEngine.js'

// Fixture: 5 records covering numeric-vs-string sort, nested department,
// and a record with a missing company (null-safety).
const RECORDS = [
  {
    id: 3,
    firstName: 'Alice',
    lastName: 'Nguyen',
    email: 'alice@example.com',
    gender: 'female',
    age: 34,
    phone: '111-111-1111',
    company: { department: 'Engineering' },
  },
  {
    id: 1,
    firstName: 'Bob',
    lastName: 'Smith',
    email: 'bob@example.com',
    gender: 'male',
    age: 9,
    phone: '222-222-2222',
    company: { department: 'Sales' },
  },
  {
    id: 2,
    firstName: 'Emma',
    lastName: 'Lopez',
    email: 'emma.lopez@example.com',
    gender: 'female',
    age: 45,
    phone: '333-333-3333',
    company: { department: 'Human Resources' },
  },
  {
    id: 10,
    firstName: 'Carol',
    lastName: 'Davis',
    email: 'carol@example.com',
    gender: 'female',
    age: 28,
    phone: '444-444-4444',
    company: { department: 'Engineering' },
  },
  {
    // No company at all — null-safety target.
    id: 5,
    firstName: 'Partial',
    lastName: 'Record',
    email: 'partial@example.com',
    gender: 'other',
    age: 51,
    phone: '555-555-5555',
  },
]

const ids = (rows) => rows.map((r) => r.id)

const q = (overrides) => ({ ...createInitialQuery(), ...overrides })

describe('queryEngine — global search (8 displayed fields)', () => {
  it('matches firstName case-insensitively', () => {
    expect(ids(searchEmployees(RECORDS, 'emma'))).toEqual([2])
  })

  it('matches email substrings', () => {
    expect(ids(searchEmployees(RECORDS, 'BOB@'))).toEqual([1])
  })

  it('matches the nested company.department field', () => {
    expect(ids(searchEmployees(RECORDS, 'engineering'))).toEqual([3, 10])
  })

  it('matches numeric fields (id, age) as strings', () => {
    expect(ids(searchEmployees(RECORDS, '34'))).toEqual([3])
    expect(ids(searchEmployees(RECORDS, '10'))).toEqual([10])
  })

  it('returns everything for an empty/whitespace query', () => {
    expect(searchEmployees(RECORDS, '')).toHaveLength(5)
    expect(searchEmployees(RECORDS, '   ')).toHaveLength(5)
  })

  it('returns [] when nothing matches', () => {
    expect(searchEmployees(RECORDS, 'zzzzz')).toEqual([])
  })
})

describe('queryEngine — column filters', () => {
  it('text filters are case-insensitive substring matches', () => {
    expect(ids(filterEmployees(RECORDS, { firstName: 'em' }))).toEqual([2])
    expect(ids(filterEmployees(RECORDS, { lastName: 'da' }))).toEqual([10])
  })

  it('gender filter is exact — "male" must NOT match "female"', () => {
    expect(ids(filterEmployees(RECORDS, { gender: 'male' }))).toEqual([1])
  })

  it('department filter is exact and skips records without company', () => {
    expect(ids(filterEmployees(RECORDS, { department: 'Engineering' }))).toEqual(
      [3, 10],
    )
  })

  it('combines multiple filters with AND', () => {
    const rows = filterEmployees(RECORDS, {
      gender: 'female',
      department: 'Engineering',
    })
    expect(ids(rows)).toEqual([3, 10])
  })

  it('ignores empty filter values', () => {
    expect(filterEmployees(RECORDS, { firstName: '', gender: '  ' })).toHaveLength(5)
  })
})

describe('queryEngine — sorting', () => {
  it('sorts numeric columns numerically (age 9 < 10 < 34 < 45 < 51)', () => {
    const rows = sortEmployees(RECORDS, { key: 'age', dir: 'asc' })
    expect(rows.map((r) => r.age)).toEqual([9, 28, 34, 45, 51])
  })

  it('numeric id sort beats lexicographic (1, 2, 3, 10)', () => {
    const rows = sortEmployees(RECORDS, { key: 'id', dir: 'asc' })
    expect(ids(rows)).toEqual([1, 2, 3, 10, 5].sort((a, b) => a - b))
  })

  it('sorts strings descending', () => {
    const rows = sortEmployees(RECORDS, { key: 'firstName', dir: 'desc' })
    expect(rows.map((r) => r.firstName)).toEqual([
      'Partial',
      'Emma',
      'Carol',
      'Bob',
      'Alice',
    ])
  })

  it('leaves order untouched when sort key is null', () => {
    const rows = sortEmployees(RECORDS, { key: null, dir: 'asc' })
    expect(ids(rows)).toEqual(ids(RECORDS))
  })

  it('places records with missing values last in both directions', () => {
    const asc = sortEmployees(RECORDS, { key: 'department', dir: 'asc' })
    const desc = sortEmployees(RECORDS, { key: 'department', dir: 'desc' })
    expect(asc[asc.length - 1].id).toBe(5) // no company → last
    expect(desc[desc.length - 1].id).toBe(5)
  })
})

describe('queryEngine — pagination + clamping', () => {
  it('slices the requested page after sorting', () => {
    const result = applyQuery(
      RECORDS,
      q({ sort: { key: 'age', dir: 'asc' }, pageSize: 2, page: 2 }),
    )
    expect(result.rows.map((r) => r.age)).toEqual([34, 45])
    expect(result.page).toBe(2)
    expect(result.total).toBe(5)
  })

  it('clamps a page beyond the end to the last page', () => {
    const result = applyQuery(RECORDS, q({ pageSize: 2, page: 99 }))
    expect(result.page).toBe(3) // ceil(5/2)
    expect(result.rows).toHaveLength(1)
  })

  it('clamps page 0 / negative to page 1', () => {
    expect(applyQuery(RECORDS, q({ page: 0 })).page).toBe(1)
    expect(applyQuery(RECORDS, q({ page: -3 })).page).toBe(1)
  })

  it('handles an empty result set without dividing by zero', () => {
    const result = applyQuery(RECORDS, q({ search: 'zzzz' }))
    expect(result.rows).toEqual([])
    expect(result.total).toBe(0)
    expect(result.page).toBe(1)
  })

  it('clampPage stays within bounds', () => {
    expect(clampPage(0, 5, 10)).toBe(1)
    expect(clampPage(23, 9, 10)).toBe(3)
    expect(clampPage(23, 2, 10)).toBe(2)
  })
})

describe('queryEngine — reset + initial query', () => {
  it('createInitialQuery has the slice-default shape', () => {
    expect(createInitialQuery()).toEqual({
      search: '',
      filters: {},
      sort: { key: null, dir: 'asc' },
      page: 1,
      pageSize: 10,
    })
  })

  it('resetQuery clears search/filters/sort/page but keeps pageSize', () => {
    const dirty = q({
      search: 'emma',
      filters: { gender: 'female' },
      sort: { key: 'age', dir: 'desc' },
      page: 4,
      pageSize: 25,
    })
    expect(resetQuery(dirty)).toEqual({
      search: '',
      filters: {},
      sort: { key: null, dir: 'asc' },
      page: 1,
      pageSize: 25,
    })
  })
})

describe('queryEngine — applyQuery pipeline', () => {
  it('runs search → filter → sort → paginate in order', () => {
    const result = applyQuery(
      RECORDS,
      q({
        search: 'a', // matches many, narrows the pool
        filters: { gender: 'female' },
        sort: { key: 'age', dir: 'desc' },
        pageSize: 10,
      }),
    )
    // Females: Alice(34), Emma(45), Carol(28) — all contain "a" in some field.
    expect(result.rows.map((r) => r.age)).toEqual([45, 34, 28])
    expect(result.total).toBe(3)
  })

  it('total reflects the filtered pool, not the raw dataset', () => {
    const result = applyQuery(RECORDS, q({ filters: { gender: 'female' } }))
    expect(result.total).toBe(3)
  })
})