export default function PageHeader({ title, subtitle, role }) {
  return (
    <div style={{ marginBottom: '1rem' }}>
      <h1 style={{ margin: '0 0 0.5rem' }}>{title}</h1>
      {subtitle && <p style={{ margin: 0, color: 'var(--gray-600)' }}>{subtitle}</p>}
      {role && <p style={{ margin: '0.5rem 0 0', color: 'var(--gray-600)' }}>Role: {role}</p>}
    </div>
  )
}