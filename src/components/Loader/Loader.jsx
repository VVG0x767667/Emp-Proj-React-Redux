import './Loader.css'

/**
 * Spinner — used for in-flight actions (form submit, retry).
 */
export function Loader({ label = 'Loading' }) {
  return (
    <span className="loader" role="status">
      <span className="loader__spinner" aria-hidden="true" />
      <span className="loader__label">{label}</span>
    </span>
  )
}

/**
 * Shimmer skeleton rows for a table body while the first load is in flight.
 * Rendered inside <tbody>; `cols` should match the visible column count.
 */
export function SkeletonRows({ rows = 6, cols = 8 }) {
  return (
    <>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <tr className="skeleton-row" key={rowIndex} aria-hidden="true">
          {Array.from({ length: cols }, (_, colIndex) => (
            <td key={colIndex}>
              <span
                className="skeleton-row__bar"
                style={{ width: `${55 + ((rowIndex * 7 + colIndex * 13) % 40)}%` }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

export default Loader