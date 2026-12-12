import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import ConfirmDialog from '../components/ConfirmDialog/ConfirmDialog.jsx'

describe('ConfirmDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <ConfirmDialog
        open={false}
        title="Reset form?"
        message="This clears every field."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('shows title + message when open', () => {
    render(
      <ConfirmDialog
        open
        title="Reset form?"
        message="This clears every field."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      screen.getByRole('dialog', { name: 'Reset form?' }),
    ).toBeInTheDocument()
    expect(screen.getByText('This clears every field.')).toBeInTheDocument()
  })

  it('keeps focus stable when the parent re-renders with a new onCancel while open', () => {
    // Regression: the focus/keydown effect depended on the onCancel prop.
    // A parent re-render with a fresh inline arrow (e.g. a toast dismissing
    // while the dialog is open) re-ran the effect, which yanked focus back
    // to the Cancel button mid-interaction.
    const { rerender } = render(
      <ConfirmDialog
        open
        title="Reset form?"
        message="This clears every field."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    const cancelButton = screen.getByRole('button', { name: 'Cancel' })
    expect(document.activeElement).toBe(cancelButton) // opened focused on Cancel

    const confirmButton = screen.getByRole('button', { name: 'Confirm' })
    confirmButton.focus()
    expect(document.activeElement).toBe(confirmButton)

    // Parent re-renders (fresh onCancel identity) — focus must not move.
    rerender(
      <ConfirmDialog
        open
        title="Reset form?"
        message="This clears every field."
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(document.activeElement).toBe(confirmButton)
  })

  it('confirm and cancel report upward', async () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <ConfirmDialog
        open
        title="Reset form?"
        message="This clears every field."
        confirmLabel="Reset"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onCancel).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('closes on Escape via cancel', async () => {
    const onCancel = vi.fn()
    render(
      <ConfirmDialog
        open
        title="Reset form?"
        message="This clears every field."
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    )
    await userEvent.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('closes on backdrop click, not on dialog clicks', async () => {
    const onCancel = vi.fn()
    render(
      <ConfirmDialog
        open
        title="Reset form?"
        message="This clears every field."
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    )
    // Click the dialog body itself — must NOT cancel.
    await userEvent.click(screen.getByRole('dialog'))
    expect(onCancel).not.toHaveBeenCalled()
    // Click the overlay (backdrop) — cancels.
    await userEvent.click(screen.getByRole('dialog').parentElement)
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('focuses Cancel on open, traps Tab inside, and restores focus on close', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onCancel = vi.fn()

    function Harness() {
      const [open, setOpen] = useState(false)
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open dialog
          </button>
          {open ? (
            <ConfirmDialog
              open
              title="Reset form?"
              message="This clears every field."
              onConfirm={() => {
                onConfirm()
                setOpen(false)
              }}
              onCancel={() => {
                onCancel()
                setOpen(false)
              }}
            />
          ) : null}
        </div>
      )
    }
    render(<Harness />)

    const trigger = screen.getByRole('button', { name: 'Open dialog' })
    await user.click(trigger)

    // Focus lands on the safe default (Cancel), not Confirm.
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()

    // Tab wraps: Cancel → Confirm → back to Cancel (only two focusables).
    await user.tab()
    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()

    // Closing returns focus to the trigger.
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledOnce()
    expect(trigger).toHaveFocus()
  })
})