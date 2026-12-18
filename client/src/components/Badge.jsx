export default function Badge({ children, variant = 'primary', className = '' }) {
  const variantClasses = {
    primary: 'badge-primary',
    success: 'badge-success',
    warning: 'badge-warning',
    danger: 'badge-danger',
    purple: 'badge-purple',
    gray: 'badge-gray',
  }

  return (
    <span className={`badge ${variantClasses[variant] || variantClasses.primary} ${className}`}>
      {children}
    </span>
  )
}