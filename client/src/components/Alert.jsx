export default function Alert({ children, variant = 'error', onClose, className = '' }) {
  const variantClasses = {
    error: 'alert-error',
    success: 'alert-success',
    info: 'alert-info',
    warning: 'alert-warning',
  }

  return (
    <div className={`alert ${variantClasses[variant] || variantClasses.error} ${className}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span>{children}</span>
      {onClose && (
        <button onClick={onClose} className="btn btn-outline btn-sm" style={{ padding: '0.125rem 0.5rem', lineHeight: 1, marginLeft: '1rem' }}>
          ✕
        </button>
      )}
    </div>
  )
}