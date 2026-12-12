import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import SearchBar from '../components/SearchBar/SearchBar.jsx'

describe('SearchBar — debounced search (D17: 300ms)', () => {
  it('holds the emit inside the debounce window, then fires once', async () => {
    const onChange = vi.fn()
    render(<SearchBar value="" onChange={onChange} />)

    const input = screen.getByRole('searchbox')
    await userEvent.type(input, 'emma')

    // Still inside the 300ms window — nothing emitted yet.
    expect(onChange).not.toHaveBeenCalled()

    // …and it fires once the window elapses.
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('emma'), {
      timeout: 2000,
    })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('collapses a burst of keystrokes into a single emit of the final value', async () => {
    const onChange = vi.fn()
    render(<SearchBar value="" onChange={onChange} />)

    await userEvent.type(screen.getByRole('searchbox'), 'alice')

    await waitFor(() => expect(onChange).toHaveBeenCalled(), {
      timeout: 2000,
    })
    // One emit, carrying the settled value — not one per keystroke.
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith('alice')
  })

  it('adopts an external reset immediately (clear filters)', () => {
    const { rerender } = render(<SearchBar value="emma" onChange={vi.fn()} />)
    const input = screen.getByRole('searchbox')
    expect(input).toHaveValue('emma')

    rerender(<SearchBar value="" onChange={vi.fn()} />)
    expect(input).toHaveValue('')
  })

  it('never re-emits a stale value when the parent re-renders after an external reset', async () => {
    // Regression: the emit effect used to depend on the onChange prop
    // identity. Parents pass inline arrows (fresh identity every render —
    // EmployeeList also re-renders every second via useNow), so after a
    // "Clear filters" reset the effect re-ran and re-emitted the stale
    // debounced value, resurrecting the search the user just cleared.
    const first = vi.fn()
    const { rerender } = render(<SearchBar value="" onChange={first} />)

    const input = screen.getByRole('searchbox')
    await userEvent.type(input, 'emma')
    await waitFor(() => expect(first).toHaveBeenCalledWith('emma'), {
      timeout: 2000,
    })

    // Parent adopts the settled value (like the slice does after setSearch)…
    const adopt = vi.fn()
    rerender(<SearchBar value="emma" onChange={adopt} />)
    // …then the user hits "Clear filters" — a NEW callback identity, exactly
    // like an inline arrow in a re-rendering parent.
    const clear = vi.fn()
    rerender(<SearchBar value="" onChange={clear} />)

    expect(input).toHaveValue('')
    // No callback may re-emit anything — now, or after the debounce window.
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(first).toHaveBeenCalledTimes(1) // only the original user emit
    expect(adopt).not.toHaveBeenCalled()
    expect(clear).not.toHaveBeenCalled()
  })

  it('exposes an accessible label', () => {
    render(<SearchBar value="" onChange={vi.fn()} label="Search staff" />)
    expect(
      screen.getByRole('searchbox', { name: 'Search staff' }),
    ).toBeEnabled()
  })
})