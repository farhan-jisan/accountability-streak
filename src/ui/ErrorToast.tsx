import { clearError, useErrorMessage } from './toast'

export function ErrorToast() {
  const message = useErrorMessage()
  if (!message) return null
  return (
    <div className="toast" role="alert">
      <span>{message}</span>
      <button type="button" className="link" onClick={clearError}>
        Dismiss
      </button>
    </div>
  )
}
