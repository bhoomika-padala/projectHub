import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, Alert, Badge } from '../components'

// Final mark = average of guide% and presentation%, per marksService.
const statusVariant = {
  not_started: 'gray',
  in_progress: 'primary',
  submitted: 'warning',
  approved: 'success',
  rejected: 'danger',
}
function computeFinal(guide, presentation) {
  if (!guide && !presentation) return null
  const guidePct = guide ? (guide.total / 50) * 100 : null
  const presPct = presentation ? (presentation.total / 50) * 100 : null
  const parts = [guidePct, presPct].filter(v => v !== null)
  if (parts.length === 0) return null
  return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length)
}

function MarkSection({ label, mark }) {
  if (!mark) {
    return (
      <span style={{ color: 'var(--gray-500)', fontSize: '0.875rem' }}>{label}: not graded yet</span>
    )
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <strong>{label}: {mark.total} / {mark.rubric?.totalMarks ?? '—'}</strong>
        {mark.rubric && <Badge variant="purple">{mark.rubric.name}</Badge>}
      </div>
      {mark.scores?.length > 0 && (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {mark.scores.map((s, i) => {
            const criterion = mark.rubric?.criteria?.find(c => c.label === s.criterion)
            return (
              <span
                key={i}
                className="badge badge-gray"
                style={{ fontSize: '0.75rem' }}
                title={criterion ? `Max ${criterion.maxMarks}` : undefined}
              >
                {s.criterion}: {s.score}{criterion ? `/${criterion.maxMarks}` : ''}
              </span>
            )
          })}
        </div>
      )}
      {mark.gradedBy && <span style={{ color: 'var(--gray-600)', fontSize: '0.8125rem' }}>Graded by {mark.gradedBy.name}</span>}
      {mark.feedback && <span style={{ color: 'var(--gray-600)', fontSize: '0.8125rem' }}>Feedback: {mark.feedback}</span>}
    </div>
  )
}

export default function Marks() {
  const { user } = useAuth()
  const [team, setTeam] = useState(null)
  const [rows, setRows] = useState([]) // [{ milestone, guide, presentation }]
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchData = async () => {
    try {
      setLoading(true)
      setError('')
      const teamsRes = await api.get('/teams')
      const myTeam = teamsRes.data.find(t => t.members?.some(m => (m._id || m) === user._id))
      if (!myTeam) {
        setTeam(null)
        setRows([])
        return
      }
      setTeam(myTeam)
      const [milestonesRes, marksRes] = await Promise.all([
        api.get(`/milestones/team/${myTeam._id}`),
        api.get(`/grading/team/${myTeam._id}`).catch(() => ({ data: null })),
      ])

      if (marksRes.data === null) {
        // Faculty/coordinator endpoint rejected us; fall back to per-milestone marks.
        const rows = milestonesRes.data.map(m => ({ milestone: m, guide: null, presentation: null }))
        setRows(rows)
        for (const row of rows) {
          try {
            const res = await api.get(`/grading/milestone/${row.milestone._id}`)
            for (const mark of res.data) {
              row[mark.kind] = mark
            }
          } catch {
            // Not graded yet or no access — leave nulls
          }
        }
      } else {
        const byMilestone = {}
        for (const item of marksRes.data) {
          byMilestone[item.milestone._id] = item
        }
        setRows(milestonesRes.data.map(m => byMilestone[m._id] || { milestone: m, guide: null, presentation: null }))
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load marks')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="app">
        <Navbar />
        <div className="loading" style={{ padding: '2rem', textAlign: 'center' }}>
          <div className="spinner"></div>
          <p style={{ marginTop: '0.5rem', color: 'var(--gray-600)' }}>Loading marks...</p>
        </div>
      </div>
    )
  }

  if (!team) {
    return (
      <div className="app">
        <Navbar />
        <PageHeader title="My Marks" subtitle="Grades and feedback for your milestones" />
        <Card>
          <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="empty-state-icon" style={{ fontSize: '3rem' }}>📊</div>
            <h3 style={{ margin: '1rem 0 0.5rem' }}>No team yet</h3>
            <p style={{ color: 'var(--gray-600)' }}>Join or create a team — marks appear once your team has graded milestones.</p>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="app">
      <Navbar />
      <PageHeader title="My Marks" subtitle={`Grades and feedback for ${team.name}`} />

      {error && <Alert variant="error" style={{ marginBottom: '1rem' }}>{error}</Alert>}

      {rows.length === 0 ? (
        <Card>
          <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="empty-state-icon" style={{ fontSize: '3rem' }}>📋</div>
            <h3 style={{ margin: '1rem 0 0.5rem' }}>No milestones yet</h3>
            <p style={{ color: 'var(--gray-600)' }}>Your coordinator hasn&apos;t set up milestones for your team.</p>
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {rows.map(row => {
            const final = computeFinal(row.guide, row.presentation)
            return (
              <Card key={row.milestone._id} title={`M${row.milestone.order} · ${row.milestone.title}`}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <Badge variant={statusVariant[row.milestone.status] || 'gray'}>
                      {row.milestone.status.replace('_', ' ')}
                    </Badge>
                    {final !== null && (
                      <Badge variant="success">Final: {final}%</Badge>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <MarkSection label="Guide marks (50%)" mark={row.guide} />
                    <MarkSection label="Presentation marks (50%)" mark={row.presentation} />
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
