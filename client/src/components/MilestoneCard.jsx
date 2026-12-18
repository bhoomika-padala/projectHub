import { Link } from 'react-router-dom'

const statusColors = {
  not_started: 'badge-gray',
  in_progress: 'badge-primary',
  submitted: 'badge-warning',
  approved: 'badge-success',
  rejected: 'badge-danger',
}

const statusLabels = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
}

export default function MilestoneCard({ milestone, showActions = false, onAction, isStudent = false }) {
  const isSubmitted = milestone.status === 'submitted'
  const canSubmit = milestone.status === 'not_started' || milestone.status === 'in_progress'

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className="badge badge-primary" style={{ minWidth: '2rem', textAlign: 'center' }}>M{milestone.order}</span>
          <h3 className="card-title" style={{ margin: 0 }}>{milestone.title}</h3>
          <span className={`badge ${statusColors[milestone.status] || 'badge-gray'}`}>
            {statusLabels[milestone.status] || milestone.status}
          </span>
        </div>
        {showActions && onAction && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {onAction.approve && isSubmitted && (
              <button onClick={() => onAction.approve(milestone._id)} className="btn btn-success btn-sm">Approve</button>
            )}
            {onAction.reject && isSubmitted && (
              <button onClick={() => onAction.reject(milestone._id)} className="btn btn-danger btn-sm">Reject</button>
            )}
            {onAction.grade && (milestone.status === 'approved' || milestone.status === 'submitted') && (
              <button onClick={() => onAction.grade(milestone._id)} className="btn btn-primary btn-sm">Grade</button>
            )}
          </div>
        )}
      </div>
      <div className="card-body">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          {milestone.dueDate && (
            <div>
              <strong>Due Date:</strong> {new Date(milestone.dueDate).toLocaleDateString()}
            </div>
          )}
          {milestone.submittedAt && (
            <div>
              <strong>Submitted:</strong> {new Date(milestone.submittedAt).toLocaleString()}
            </div>
          )}
          {milestone.reviewDate && (
            <div>
              <strong>Review:</strong> {new Date(milestone.reviewDate).toLocaleDateString()} at {milestone.reviewTime} ({milestone.reviewVenue})
            </div>
          )}
        </div>
        {milestone.submissionLink && (
          <div style={{ marginBottom: '1rem' }}>
            <strong>Submission:</strong>
            <a href={milestone.submissionLink} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm" style={{ marginLeft: '0.5rem' }}>
              View Submission
            </a>
          </div>
        )}
        {isStudent && canSubmit && !milestone.submissionLink && (
          <Link to={`/milestones/submit/${milestone._id}`} className="btn btn-primary">
            Submit Milestone
          </Link>
        )}
        {isStudent && isSubmitted && !milestone.submissionLink && (
          <div className="alert alert-info" style={{ marginTop: '0.5rem' }}>
            Submitted for review. Awaiting guide approval.
          </div>
        )}
      </div>
    </div>
  )
}