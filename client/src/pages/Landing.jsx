import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function Landing() {
  const { user } = useAuth()

  return (
    <div className="landing-page">
      <section className="landing-hero">
        <span className="landing-badge">Academic Project Management</span>
        <h1 className="landing-title">ProjectHub</h1>
        <p className="landing-subtitle">
          Track student teams, milestones, faculty reviews, and rubric-based grading in one place.
        </p>

        <div className="landing-actions">
          {user ? (
            <Link to="/dashboard" className="btn-hero-primary">
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-hero-primary">
                Sign In
              </Link>
              <Link to="/register" className="btn-hero-secondary">
                Student Sign Up
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="landing-roles">
        <div className="role-card">
          <h3>Students</h3>
          <p>Create or join teams, submit project milestones, and view marks and feedback.</p>
        </div>
        <div className="role-card">
          <h3>Faculty Guides</h3>
          <p>Review assigned teams, track milestone progress, and submit guide marks.</p>
        </div>
        <div className="role-card">
          <h3>Coordinators</h3>
          <p>Manage users, assign guides, define rubrics, and enter presentation grades.</p>
        </div>
      </section>
    </div>
  )
}