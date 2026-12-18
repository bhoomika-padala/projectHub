export default function Tabs({ activeTab, onChange, tabs }) {
  return (
    <div className="tabs" style={{ borderBottom: '1px solid var(--gray-200)', marginBottom: '1.5rem' }}>
      <nav style={{ display: 'flex', gap: '0.25rem' }} role="tablist">
        {tabs.map(tab => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => onChange(tab.id)}
            style={{
              padding: '0.75rem 1.25rem',
              border: 'none',
              background: activeTab === tab.id ? 'var(--primary-color, #4f46e5)' : 'transparent',
              color: activeTab === tab.id ? 'white' : 'var(--gray-700)',
              fontWeight: 500,
              fontSize: '0.875rem',
              borderRadius: 'var(--radius) var(--radius) 0 0',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              borderBottom: activeTab === tab.id ? '2px solid var(--primary-color, #4f46e5)' : '2px solid transparent',
              marginBottom: '-1px',
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>
    </div>
  )
}