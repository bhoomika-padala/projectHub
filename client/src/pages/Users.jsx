import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, Alert, Badge } from '../components'

export default function Users() {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchUsers = async () => {
    try {
      setLoading(true)
      setError('')
      const res = await api.get('/users/all')
      setUsers(res.data)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load users. Please try again.')
      setUsers([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user?.role === 'coordinator') {
      fetchUsers()
    }
  }, [user])

  const isCoordinator = user?.role === 'coordinator'

  if (!isCoordinator) {
    return (
      <div className="app">
        <Navbar />
        <PageHeader title="Manage Users" subtitle="Access restricted to coordinators" />
        <Card>
          <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="empty-state-icon" style={{ fontSize: '3rem' }}>🔒</div>
            <h3 style={{ margin: '1rem 0 0.5rem' }}>Access Denied</h3>
            <p style={{ color: 'var(--gray-600)' }}>Only coordinators can access user management.</p>
          </div>
        </Card>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="app">
        <Navbar />
        <PageHeader title="Manage Users" subtitle="View and manage all users" />
        <div className="loading" style={{ padding: '2rem', textAlign: 'center' }}>
          <div className="spinner"></div>
          <p style={{ marginTop: '0.5rem', color: 'var(--gray-600)' }}>Loading users...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <Navbar />
      <PageHeader title="Manage Users" subtitle="View and manage all users in the system" />

      {error && <Alert variant="error" style={{ marginBottom: '1rem' }}>{error}</Alert>}

      <Card>
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 className="card-title" style={{ margin: 0 }}>All Users</h2>
          <span style={{ color: 'var(--gray-600)', fontSize: '0.875rem' }}>
            {users.length} users total
          </span>
        </div>

        {users.length === 0 ? (
          <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="empty-state-icon" style={{ fontSize: '3rem' }}>👤</div>
            <h3 style={{ margin: '1rem 0 0.5rem' }}>No users found</h3>
            <p style={{ color: 'var(--gray-600)' }}>
              {error || 'No users found in the system.'}
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--gray-200)' }}>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontWeight: 600, color: 'var(--gray-700)' }}>Name</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontWeight: 600, color: 'var(--gray-700)' }}>Email</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontWeight: 600, color: 'var(--gray-700)' }}>Role</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontWeight: 600, color: 'var(--gray-700)' }}>Branch</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontWeight: 600, color: 'var(--gray-700)' }}>Year</th>
                  <th style={{ textAlign: 'left', padding: '0.75rem', fontWeight: 600, color: 'var(--gray-700)' }}>ID</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u._id} style={{ borderBottom: '1px solid var(--gray-100)' }}>
                    <td style={{ padding: '0.75rem' }}>{u.name}</td>
                    <td style={{ padding: '0.75rem' }}>{u.email}</td>
                    <td style={{ padding: '0.75rem' }}>
                      <Badge variant={u.role === 'student' ? 'primary' : u.role === 'faculty' ? 'success' : 'warning'}>
                        {u.role}
                      </Badge>
                    </td>
                    <td style={{ padding: '0.75rem', color: 'var(--gray-600)' }}>{u.branch || '—'}</td>
                    <td style={{ padding: '0.75rem', color: 'var(--gray-600)' }}>{u.year || '—'}</td>
                    <td style={{ padding: '0.75rem', fontFamily: 'monospace', fontSize: '0.8125rem', color: 'var(--gray-500)' }}>{u._id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}