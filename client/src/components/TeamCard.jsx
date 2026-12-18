import { Link } from 'react-router-dom'

export default function TeamCard({ team, showGuide = true, showActions = false, onAction }) {
  const statusColors = {
    pending: 'badge-warning',
    approved: 'badge-success',
    rejected: 'badge-danger',
  }

  const statusLabels = {
    pending: 'Pending Approval',
    approved: 'Approved',
    rejected: 'Rejected',
  }

  const memberNames = team.members?.map(m => m.name).join(', ') || 'No members'

  return (
    <div className="card" style={{ marginBottom: '1rem' }}>
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <h3 className="card-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {team.name}
            <span className={`badge ${statusColors[team.status] || 'badge-gray'}`}>
              {statusLabels[team.status] || team.status}
            </span>
          </h3>
          {team.title && <p style={{ margin: '0.25rem 0 0', color: 'var(--gray-600)' }}>{team.title}</p>}
        </div>
        {showActions && onAction && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {onAction.approve && team.status === 'pending' && (
              <button onClick={() => onAction.approve(team._id)} className="btn btn-success btn-sm">Approve</button>
            )}
            {onAction.reject && team.status === 'pending' && (
              <button onClick={() => onAction.reject(team._id)} className="btn btn-danger btn-sm">Reject</button>
            )}
            {onAction.assignGuide && team.status === 'approved' && !team.guide && (
              <button onClick={() => onAction.assignGuide(team._id)} className="btn btn-primary btn-sm">Assign Guide</button>
            )}
          </div>
        )}
      </div>
      <div className="card-body">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <strong>Branch:</strong> {team.branch}
          </div>
          <div>
            <strong>Year:</strong> {team.year}
          </div>
          <div>
            <strong>Join Code:</strong> <code style={{ background: 'var(--gray-100)', padding: '0.125rem 0.375rem', borderRadius: 'var(--radius)' }}>{team.joinCode}</code>
          </div>
        </div>
        <div style={{ marginBottom: '0.5rem' }}>
          <strong>Members:</strong> {memberNames}
        </div>
        {showGuide && team.guide && (
          <div style={{ marginBottom: '0.5rem' }}>
            <strong>Guide:</strong> {team.guide.name} ({team.guide.email})
          </div>
        )}
        {showGuide && !team.guide && team.status === 'approved' && (
          <div style={{ marginBottom: '0.5rem', color: 'var(--warning-color, #856404)' }}>
            <strong>Guide:</strong> Not assigned
          </div>
        )}
        {team.abstract && (
          <div style={{ marginTop: '0.5rem', padding: '0.75rem', background: 'var(--gray-50)', borderRadius: 'var(--radius)', fontSize: '0.875rem', color: 'var(--gray-700)' }}>
            <strong>Abstract:</strong> {team.abstract}
          </div>
        )}
        {(team.domain || team.repositoryLink || (team.technologies && team.technologies.length > 0)) && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', marginTop: '0.75rem', fontSize: '0.875rem' }}>
            {team.domain && (
              <div>
                <strong>Domain:</strong> {team.domain}
              </div>
            )}
            {team.technologies && team.technologies.length > 0 && (
              <div>
                <strong>Technologies:</strong> {team.technologies.join(', ')}
              </div>
            )}
            {team.repositoryLink && (
              <div>
                <strong>Repo:</strong>{' '}
                <a href={team.repositoryLink} target="_blank" rel="noreferrer">
                  {team.repositoryLink}
                </a>
              </div>
            )}
          </div>
        )}
        {team.problemStatement && (
          <div style={{ marginTop: '0.5rem', padding: '0.75rem', background: 'var(--gray-50)', borderRadius: 'var(--radius)', fontSize: '0.875rem', color: 'var(--gray-700)' }}>
            <strong>Problem Statement:</strong> {team.problemStatement}
          </div>
        )}
        {team.objectives && (
          <div style={{ marginTop: '0.5rem', padding: '0.75rem', background: 'var(--gray-50)', borderRadius: 'var(--radius)', fontSize: '0.875rem', color: 'var(--gray-700)' }}>
            <strong>Objectives:</strong> {team.objectives}
          </div>
        )}
      </div>
    </div>
  )
}