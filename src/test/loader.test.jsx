import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Loader, SkeletonRows } from '../components/Loader/Loader.jsx'

describe('Loader', () => {
  it('renders a status spinner with its label', () => {
    render(<Loader label="Saving…" />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Saving…')
    expect(status.querySelector('.loader__spinner')).toBeInTheDocument()
  })
})

describe('SkeletonRows', () => {
  it('renders the requested number of shimmer rows × columns', () => {
    const { container } = render(
      <table>
        <tbody>
          <SkeletonRows rows={4} cols={8} />
        </tbody>
      </table>,
    )
    const rows = container.querySelectorAll('.skeleton-row')
    expect(rows).toHaveLength(4)
    rows.forEach((row) => {
      expect(row.querySelectorAll('.skeleton-row__bar')).toHaveLength(8)
    })
  })

  it('is hidden from assistive tech (decorative)', () => {
    const { container } = render(
      <table>
        <tbody>
          <SkeletonRows rows={1} cols={2} />
        </tbody>
      </table>,
    )
    expect(container.querySelector('.skeleton-row')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })
})