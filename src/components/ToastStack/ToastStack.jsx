import Toast from '../Toast/Toast.jsx'

/**
 * Fixed-position stack of live toasts (bottom-right). Presentational:
 * the page owns the toast list + auto-dismiss timers.
 * `toasts`: [{ id, type: 'success' | 'error', message }]
 */
export default function ToastStack({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null

  return (
    <div className="toast-stack">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          type={toast.type}
          message={toast.message}
          onDismiss={() => onDismiss?.(toast.id)}
        />
      ))}
    </div>
  )
}