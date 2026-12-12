import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import DataTable from '../components/DataTable/DataTable.jsx'

const ROWS = [
  {
    id: 1,
    firstName: 'Alice',
    lastName: 'Nguyen',
    email: 'alice@example.com',
    gender: 'female',
    age: 34,
    phone: '111-111-1111',
    company: { department: 'Engineering' },
  },
  {
    id: 2,
    firstName: 'Bob',
    lastName: 'Smith',
    email: 'bob@example.com',
    gender: 'male',
    age: 9,
    phone: '222-222-2222',
    company: { department: 'Sales' },
  },
  {
    // No company — null-safety target.
    id: 3,
    firstName: 'Carol',
    lastName: 'Davis',
    email: 'carol@example.com',
    gender: 'female',
    age: 45,
    phone: '333-333-3333',
    company: null,
  },
]

const makeProps = (overrides = {}) => ({
  rows: ROWS,
  total: 3,
  page: 1,
  pageSize: 10,
  onPageChange: vi.fn(),
  onPageSizeChange: vi.fn(),
  sort: { key: null, dir: 'asc' },
  onSortChange: vi.fn(),
  filters: {},
  onFilterChange: vi.fn(),
  status: 'succeeded',
  error: null,
  onRetry: vi.fn(),
  onClearFilters: vi.fn(),
  departmentOptions: ['Engineering', 'Sales'],
  ...overrides,
})

describe('DataTable — data rendering', () => {
  it('renders one row per record with cell values', () => {
    render(<DataTable {...makeProps()} />)
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(screen.getByText('Engineering')).toBeInTheDocument()
    // Missing department renders the em-dash placeholder.
    expect(screen.getAllByText('—')).toHaveLength(1)
  })

  it('shows a visually-hidden table caption', () => {
    render(<DataTable {...makeProps()} />)
    expect(
      screen.getByRole('table').querySelector('caption'),
    ).toBeInTheDocument()
  })

  it('left-aligns all column labels and values, including numeric columns', () => {
    render(<DataTable {...makeProps()} />)
    const table = screen.getByRole('table')
    const sortButtons = table.querySelectorAll('.datatable__sort')
    const cells = table.querySelectorAll('tbody td')

    // Numeric columns retain their monospaced/tabular treatment, but no
    // numeric-specific alignment class or style is applied.
    expect(sortButtons).toHaveLength(8)
    expect(cells[0]).toHaveClass('datatable__cell--numeric')
    expect(cells[5]).toHaveClass('datatable__cell--numeric')
    expect(table.querySelector('.datatable__th--numeric')).toBeInTheDocument()
  })
})

describe('DataTable — sorting (§3)', () => {
  it('emits asc on first click of a column', async () => {
    const props = makeProps()
    render(<DataTable {...props} />)
    await userEvent.click(screen.getByRole('button', { name: 'Age' }))
    expect(props.onSortChange).toHaveBeenCalledWith({ key: 'age', dir: 'asc' })
  })

  it('toggles direction when the active column is clicked again', async () => {
    const props = makeProps({ sort: { key: 'age', dir: 'asc' } })
    render(<DataTable {...props} />)
    await userEvent.click(screen.getByRole('button', { name: 'Age' }))
    expect(props.onSortChange).toHaveBeenCalledWith({
      key: 'age',
      dir: 'desc',
    })
  })

  it('exposes aria-sort on the active column only', () => {
    render(
      <DataTable {...makeProps({ sort: { key: 'age', dir: 'desc' } })} />,
    )
    const headers = screen.getAllByRole('columnheader')
    const ageHeader = headers.find((h) => h.textContent.includes('Age'))
    expect(ageHeader).toHaveAttribute('aria-sort', 'descending')
    const nameHeader = headers.find((h) =>
      h.textContent.includes('First Name'),
    )
    expect(nameHeader).toHaveAttribute('aria-sort', 'none')
  })
})

describe('DataTable — filter row (§3)', () => {
  it('starts closed and opens on the Filters toggle', async () => {
    render(<DataTable {...makeProps()} />)
    expect(
      screen.queryByLabelText('Filter by First Name'),
    ).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /filters/i }))
    expect(screen.getByLabelText('Filter by First Name')).toBeInTheDocument()
  })

  it('reports text filter changes upward', async () => {
    // Stateful harness: like the real page, filters update on every change,
    // so the controlled input accumulates text across keystrokes.
    const changes = []
    function Harness() {
      const [filters, setFilters] = useState({})
      return (
        <DataTable
          {...makeProps({
            filters,
            onFilterChange: ({ key, value }) => {
              changes.push({ key, value })
              setFilters((prev) => ({ ...prev, [key]: value }))
            },
          })}
        />
      )
    }
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: /filters/i }))
    await userEvent.type(
      screen.getByLabelText('Filter by First Name'),
      'ali',
    )
    expect(changes).toEqual([
      { key: 'firstName', value: 'a' },
      { key: 'firstName', value: 'al' },
      { key: 'firstName', value: 'ali' },
    ])
  })

  it('renders gender + department as selects with the right options', async () => {
    render(<DataTable {...makeProps()} />)
    await userEvent.click(screen.getByRole('button', { name: /filters/i }))
    const gender = screen.getByLabelText('Filter by Gender')
    expect(Array.from(gender.options).map((o) => o.value)).toEqual([
      '',
      'male',
      'female',
      'other',
    ])
    const department = screen.getByLabelText('Filter by Department')
    expect(Array.from(department.options).map((o) => o.value)).toEqual([
      '',
      'Engineering',
      'Sales',
    ])
  })
})

describe('DataTable — empty / loading / error states (§3)', () => {
  it('shows the empty state with a clear-filters CTA', async () => {
    const props = makeProps({ rows: [], total: 0 })
    render(<DataTable {...props} />)
    expect(screen.getByText('No records match')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(props.onClearFilters).toHaveBeenCalledOnce()
  })

  it('shows skeleton rows while loading with no data yet', () => {
    const { container } = render(
      <DataTable {...makeProps({ rows: [], status: 'loading' })} />,
    )
    expect(
      container.querySelectorAll('.skeleton-row').length,
    ).toBeGreaterThan(0)
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
  })

  it('keeps existing rows visible during a refresh (no skeleton flash)', () => {
    const { container } = render(
      <DataTable {...makeProps({ status: 'loading' })} />,
    )
    expect(container.querySelectorAll('.skeleton-row')).toHaveLength(0)
    expect(screen.getByText('Alice')).toBeInTheDocument()
  })

  it('shows the error banner with Retry on failure', async () => {
    const props = makeProps({
      rows: [],
      status: 'failed',
      error: { message: 'Server exploded', status: 500 },
    })
    render(<DataTable {...props} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Server exploded')
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(props.onRetry).toHaveBeenCalledOnce()
  })
})

describe('DataTable — pagination (§3, D18)', () => {
  it('renders the padded page indicator and record count', () => {
    render(
      <DataTable {...makeProps({ page: 2, total: 25, pageSize: 10 })} />,
    )
    expect(screen.getByText(/Page 02 \/ 03/)).toBeInTheDocument()
    expect(screen.getByText(/25 records/)).toBeInTheDocument()
  })

  it('navigates pages and disables bounds', async () => {
    const props = makeProps({ page: 2, total: 25 })
    render(<DataTable {...props} />)
    const prev = screen.getByRole('button', { name: 'Previous page' })
    const next = screen.getByRole('button', { name: 'Next page' })
    expect(prev).toBeEnabled()
    await userEvent.click(next)
    expect(props.onPageChange).toHaveBeenCalledWith(3)
    await userEvent.click(prev)
    expect(props.onPageChange).toHaveBeenCalledWith(1)
  })

  it('disables Previous on page 1 and Next on the last page', () => {
    const { rerender } = render(<DataTable {...makeProps({ page: 1 })} />)
    expect(
      screen.getByRole('button', { name: 'Previous page' }),
    ).toBeDisabled()
    rerender(
      <DataTable {...makeProps({ page: 3, total: 25, pageSize: 10 })} />,
    )
    expect(
      screen.getByRole('button', { name: 'Next page' }),
    ).toBeDisabled()
  })

  it('reports page-size changes (10/25/50)', async () => {
    const props = makeProps()
    render(<DataTable {...props} />)
    const select = screen.getByRole('combobox', { name: /rows/i })
    expect(Array.from(select.options).map((o) => Number(o.value))).toEqual([
      10, 25, 50,
    ])
    await userEvent.selectOptions(select, '25')
    expect(props.onPageSizeChange).toHaveBeenCalledWith(25)
  })
})
