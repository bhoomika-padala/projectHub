import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/dashboard" className="navbar-brand">
          ProjectHub
        </NavLink>

        <nav className="navbar-links">
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/teams">
            {user?.role === 'coordinator' ? 'All Teams' : 'Teams'}
          </NavLink>
          <NavLink to="/milestones">Milestones</NavLink>

          {(user?.role === 'faculty' || user?.role === 'coordinator') && (
            <>
              <NavLink to="/grading">Grading</NavLink>
              <NavLink to="/reviews">Reviews</NavLink>
            </>
          )}

          {user?.role === 'student' && <NavLink to="/marks">Marks</NavLink>}
          {user?.role === 'coordinator' && <NavLink to="/users">Manage Users</NavLink>}
        </nav>

        <div className="navbar-user">
          <span className="navbar-role">
            {user?.name || 'User'}
            {user?.name?.toLowerCase() !== user?.role?.toLowerCase() && (
              <span className="role-pill">{user?.role}</span>
            )}
          </span>
          <button type="button" onClick={handleLogout} className="btn-logout">
            Logout
          </button>
        </div>
      </div>
    </header>
  )
}