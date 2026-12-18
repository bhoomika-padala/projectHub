import { useAuth } from '../context/AuthContext.jsx'
import { Link, useNavigate } from 'react-router-dom'
import { Navbar, PageHeader } from '../components'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) return null

  const roleDashboards = {
    student: (
      <div className="dashboard-grid">
        <Link to="/teams" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#d6eaff', color: '#004085' }}>👥</div>
          <h3 className="dashboard-card-title">My Teams</h3>
          <p className="dashboard-card-desc">View and manage your project teams</p>
        </Link>
        <Link to="/milestones" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#d4edda', color: '#155724' }}>📋</div>
          <h3 className="dashboard-card-title">Milestones</h3>
          <p className="dashboard-card-desc">Track and submit milestone deliverables</p>
        </Link>
        <Link to="/marks" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#fff3cd', color: '#856404' }}>📊</div>
          <h3 className="dashboard-card-title">My Marks</h3>
          <p className="dashboard-card-desc">View your grades and feedback</p>
        </Link>
      </div>
    ),
    faculty: (
      <div className="dashboard-grid">
        <Link to="/teams" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#d6eaff', color: '#004085' }}>👥</div>
          <h3 className="dashboard-card-title">Teams to Guide</h3>
          <p className="dashboard-card-desc">Review teams you're guiding</p>
        </Link>
        <Link to="/grading" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#f8d7da', color: '#721c24' }}>✍️</div>
          <h3 className="dashboard-card-title">Grade Submissions</h3>
          <p className="dashboard-card-desc">Grade guide marks (50%) for milestones</p>
        </Link>
        <Link to="/reviews" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#e9d8fd', color: '#4c1d95' }}>📝</div>
          <h3 className="dashboard-card-title">Reviews</h3>
          <p className="dashboard-card-desc">Submit peer/guide reviews</p>
        </Link>
      </div>
    ),
    coordinator: (
      <div className="dashboard-grid">
        <Link to="/teams" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#d6eaff', color: '#004085' }}>👥</div>
          <h3 className="dashboard-card-title">All Teams</h3>
          <p className="dashboard-card-desc">View and manage all project teams</p>
        </Link>
        <Link to="/milestones" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#d4edda', color: '#155724' }}>📋</div>
          <h3 className="dashboard-card-title">Milestone Templates</h3>
          <p className="dashboard-card-desc">Create and manage milestone templates</p>
        </Link>
        <Link to="/grading" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#f8d7da', color: '#721c24' }}>🎓</div>
          <h3 className="dashboard-card-title">Presentation Grading</h3>
          <p className="dashboard-card-desc">Grade presentation marks (50%)</p>
        </Link>
        <Link to="/users" className="dashboard-card">
          <div className="dashboard-card-icon" style={{ background: '#e9d8fd', color: '#4c1d95' }}>👤</div>
          <h3 className="dashboard-card-title">Manage Users</h3>
          <p className="dashboard-card-desc">Add, edit, or remove users</p>
        </Link>
      </div>
    ),
  }

  return (
    <div className="app">
      <Navbar />
      <PageHeader
        title="Dashboard"
        subtitle={`Welcome back, ${user.name}${user.rollNumber ? ` (${user.rollNumber})` : ''}`}
      />
      {roleDashboards[user.role]}
    </div>
  )
}