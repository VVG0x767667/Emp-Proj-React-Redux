import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import Toast from '../components/Toast/Toast.jsx'

describe('Toast', () => {
  it('renders a success toast as a polite status', () => {
    render(<Toast type="success" message="Employee added." />)
    const toast = screen.getByRole('status')
    expect(toast).toHaveTextContent('Employee added.')
  })

  it('renders an error toast as an assertive alert', () => {
    render(<Toast type="error" message="Upload failed." />)
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed.')
  })

  it('dismiss button reports upward', async () => {
    const onDismiss = vi.fn()
    render(
      <Toast type="success" message="Employee added." onDismiss={onDismiss} />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })
})