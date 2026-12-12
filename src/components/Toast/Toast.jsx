import './Toast.css'

/**
 * Single toast notification. The caller owns placement (a stack container)
 * and lifetime; this component is presentational.
 * `type`: 'success' (ledger green) | 'error' (vermilion-red).
 */
export default function Toast({ type = 'success', message, onDismiss }) {
  const isError = type === 'error'
  return (
    <div
      className={`toast toast--${isError ? 'error' : 'success'}`}
      role={isError ? 'alert' : 'status'}
    >
      <span className="toast__mark" aria-hidden="true">
        {isError ? (
          <svg width="14" height="14" viewBox="0 0 14 14">
            <path
              d="M7 1.5 L13 12.5 H1 Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <line x1="7" y1="5.5" x2="7" y2="8.5" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="7" cy="10.6" r="0.9" fill="currentColor" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14">
            <path
              d="M2.5 7.5 L5.5 10.5 L11.5 3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
      <p className="toast__message">{message}</p>
      {onDismiss ? (
        <button
          type="button"
          className="toast__dismiss"
          aria-label="Dismiss notification"
          onClick={onDismiss}
        >
          ×
        </button>
      ) : null}
    </div>
  )
}