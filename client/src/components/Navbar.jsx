import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  if (!user) return null

  const navLinks = {
    student: [
      { path: '/teams', label: 'My Teams' },
      { path: '/milestones', label: 'Milestones' },
      { path: '/marks', label: 'My Marks' },
    ],
    faculty: [
      { path: '/teams', label: 'Teams to Guide' },
      { path: '/grading', label: 'Grade Submissions' },
      { path: '/reviews', label: 'Reviews' },
    ],
    coordinator: [
      { path: '/teams', label: 'All Teams' },
      { path: '/milestones', label: 'Milestone Templates' },
      { path: '/grading', label: 'Presentation Grading' },
      { path: '/users', label: 'Manage Users' },
      { path: '/reviews', label: 'Reviews' },
    ],
  }

  const links = navLinks[user.role] || []

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="navbar">
      <Link to="/dashboard" className="navbar-brand">ProjectHub</Link>
      <nav className="navbar-nav">
        {links.map((link) => (
          <Link
            key={link.path}
            to={link.path}
            className={`navbar-link ${location.pathname === link.path ? 'active' : ''}`}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="navbar-user">
        <span className="navbar-role">
          {user.name} • <span className={`badge badge-${user.role === 'student' ? 'primary' : user.role === 'faculty' ? 'danger' : 'purple'}`}>{user.role}</span>
        </span>
        <button onClick={handleLogout} className="btn btn-outline btn-sm">
          Logout
        </button>
      </div>
    </header>
  )
}