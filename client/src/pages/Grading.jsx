import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, Button, Alert, Badge, Modal, RubricForm } from '../components'

// RubricForm manages scores as an object keyed by criterion id.
// The backend expects an array of { criterion: label, score }.
const statusVariant = {
  not_started: 'gray',
  in_progress: 'primary',
  submitted: 'warning',
  approved: 'success',
  rejected: 'danger',
}
function objectScoresToArray(rubric, scoreObj) {
  return rubric.criteria.map(c => ({
    criterion: c.label,
    score: scoreObj[c._id || c.id] ?? 0
  }))
}

export default function Grading() {
  const { user } = useAuth()
  const [teams, setTeams] = useState([])
  const [selectedTeam, setSelectedTeam] = useState(null)
  const [milestones, setMilestones] = useState([])
  const [marksByMilestone, setMarksByMilestone] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Grade modal state
  const [gradeTarget, setGradeTarget] = useState(null) // { milestone, kind }
  const [rubricInput, setRubricInput] = useState('')
  const [rubric, setRubric] = useState(null)
  const [rubricError, setRubricError] = useState('')
  const [scoreObj, setScoreObj] = useState({})
  const [feedback, setFeedback] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isFaculty = user?.role === 'faculty'
  const isCoordinator = user?.role === 'coordinator'
  const gradeKind = isFaculty ? 'guide' : 'presentation'

  const fetchMarksForMilestone = async (milestone) => {
    try {
      const res = await api.get(`/grading/milestone/${milestone._id}`)
      return { milestoneId: milestone._id, marks: res.data }
    } catch {
      return { milestoneId: milestone._id, marks: [] }
    }
  }

  const fetchData = async () => {
    try {
      setLoading(true)
      setError('')
      const teamsRes = await api.get('/teams')
      const visibleTeams = isFaculty
        ? teamsRes.data.filter(t => t.guide?._id === user._id || t.guide === user._id)
        : teamsRes.data
      setTeams(visibleTeams)
      if (visibleTeams.length > 0) {
        await selectTeam(visibleTeams[0])
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load grading data')
    } finally {
      setLoading(false)
    }
  }

  const selectTeam = async (team) => {
    setSelectedTeam(team)
    setMilestones([])
    setMarksByMilestone({})
    try {
      const [milestonesRes, marksRes] = await Promise.all([
        api.get(`/milestones/team/${team._id}`),
        api.get(`/grading/team/${team._id}`),
      ])
      setMilestones(milestonesRes.data)
      const byMilestone = {}
      for (const item of marksRes.data) {
        byMilestone[item.milestone._id] = item
      }
      setMarksByMilestone(byMilestone)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load team milestones')
    }
  }

  const openGradeModal = (milestone, kind) => {
    setGradeTarget({ milestone, kind })
    setRubricInput('')
    setRubric(null)
    setRubricError('')
    setScoreObj({})
    setFeedback('')
  }

  // There is no rubrics list endpoint; rubric data is recovered from existing
  // marks (marks embed the full rubric), otherwise the ID must be entered manually.
  const loadRubricFromId = async () => {
    setRubricError('')
    setRubric(null)
    if (!rubricInput.trim()) {
      setRubricError('Enter a rubric ID')
      return
    }
    try {
      // Try an existing mark first — it embeds the rubric with criteria.
      for (const key of Object.keys(marksByMilestone)) {
        const entry = marksByMilestone[key]
        const mark = entry?.[gradeKind]
        if (mark?.rubric?._id === rubricInput.trim()) {
          setRubric(mark.rubric)
          return
        }
      }
      // Fall back to submitting with this rubric id and letting the server
      // validate it — fetch criteria from any mark in the system for this kind.
      const res = await api.get(`/grading/team/${selectedTeam._id}`)
      for (const item of res.data) {
        for (const kind of ['guide', 'presentation']) {
          const mark = item[kind]
          if (mark?.rubric?._id === rubricInput.trim() && mark.rubric.criteria) {
            setRubric(mark.rubric)
            return
          }
        }
      }
      setRubricError('Rubric found by ID but criteria are unknown. Paste a rubric ID from an existing mark, or seed rubrics first.')
    } catch {
      setRubricError('Could not resolve rubric. Enter a rubric ID from an existing mark.')
    }
  }

  const handleSubmitGrade = async () => {
    if (!rubric) return
    const scores = objectScoresToArray(rubric, scoreObj)
    const missing = scores.filter(s => s.score === null || s.score === undefined || Number.isNaN(s.score))
    if (missing.length > 0) {
      setError('Enter a score for every criterion before submitting')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await api.post('/grading/submit', {
        milestoneId: gradeTarget.milestone._id,
        kind: gradeTarget.kind,
        rubricId: rubric._id,
        scores,
        feedback: feedback.trim() || undefined,
      })
      setGradeTarget(null)
      await selectTeam(selectedTeam)
    } catch (err) {
      const details = err.response?.data?.details
      setError(details?.length ? `${err.response?.data?.error}: ${details.join('; ')}` : (err.response?.data?.error || 'Failed to submit grades'))
    } finally {
      setSubmitting(false)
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
          <p style={{ marginTop: '0.5rem', color: 'var(--gray-600)' }}>Loading grading...</p>
        </div>
      </div>
    )
  }

  const gradeableStatuses = ['submitted', 'approved']

  return (
    <div className="app">
      <Navbar />
      <PageHeader
        title="Grading"
        subtitle={isFaculty ? 'Grade guide marks (50%) for milestones of teams you guide' : 'Grade presentation marks (50%) for team milestones'}
      />

      {error && <Alert variant="error" style={{ marginBottom: '1rem' }}>{error}</Alert>}

      {teams.length === 0 ? (
        <Card>
          <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="empty-state-icon" style={{ fontSize: '3rem' }}>✍️</div>
            <h3 style={{ margin: '1rem 0 0.5rem' }}>No teams to grade</h3>
            <p style={{ color: 'var(--gray-600)' }}>
              {isFaculty ? 'You are not the guide of any approved team yet.' : 'No teams available.'}
            </p>
          </div>
        </Card>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
            {teams.map(team => (
              <button
                key={team._id}
                onClick={() => selectTeam(team)}
                className="badge"
                style={{
                  cursor: 'pointer',
                  border: '1px solid ' + (selectedTeam?._id === team._id ? 'var(--primary-color, #4f46e5)' : 'var(--gray-200)'),
                  background: selectedTeam?._id === team._id ? 'var(--primary-color, #4f46e5)' : 'white',
                  color: selectedTeam?._id === team._id ? 'white' : 'var(--gray-700)',
                  padding: '0.5rem 0.875rem',
                  borderRadius: '9999px',
                }}
              >
                {team.name}
              </button>
            ))}
          </div>

          {selectedTeam && milestones.length === 0 ? (
            <Card>
              <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
                <div className="empty-state-icon" style={{ fontSize: '3rem' }}>📋</div>
                <h3 style={{ margin: '1rem 0 0.5rem' }}>No milestones for this team</h3>
                <p style={{ color: 'var(--gray-600)' }}>Milestones appear here once the team has them set up.</p>
              </div>
            </Card>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {milestones.map(milestone => {
                const entry = marksByMilestone[milestone._id]
                const existingMark = entry?.[gradeKind]
                const canGrade = gradeableStatuses.includes(milestone.status)
                return (
                  <Card key={milestone._id} title={`M${milestone.order} · ${milestone.title}`}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <Badge variant={statusVariant[milestone.status] || 'gray'}>
                          {milestone.status.replace('_', ' ')}
                        </Badge>
                        <span style={{ color: 'var(--gray-600)', fontSize: '0.875rem' }}>
                          {milestone.dueDate ? `Due ${new Date(milestone.dueDate).toLocaleDateString()}` : 'No due date'}
                        </span>
                      </div>

                      {existingMark ? (
                        <div style={{ padding: '0.75rem', background: 'var(--gray-50)', borderRadius: 'var(--radius)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                            <strong>{isFaculty ? 'Guide marks' : 'Presentation marks'}: {existingMark.total} / {existingMark.rubric?.totalMarks ?? '—'}</strong>
                            {existingMark.rubric && <Badge variant="purple">{existingMark.rubric.name}</Badge>}
                          </div>
                          {existingMark.gradedBy && (
                            <span style={{ color: 'var(--gray-600)', fontSize: '0.875rem' }}>Graded by {existingMark.gradedBy.name}</span>
                          )}
                          {existingMark.feedback && (
                            <span style={{ color: 'var(--gray-600)', fontSize: '0.875rem' }}>Feedback: {existingMark.feedback}</span>
                          )}
                        </div>
                      ) : canGrade ? (
                        <Button variant="primary" size="sm" onClick={() => openGradeModal(milestone, gradeKind)}>
                          Grade {isFaculty ? 'guide' : 'presentation'} marks
                        </Button>
                      ) : (
                        <span style={{ color: 'var(--gray-500)', fontSize: '0.875rem' }}>
                          Not yet gradeable — milestone must be submitted.
                        </span>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={!!gradeTarget}
        onClose={() => setGradeTarget(null)}
        title={gradeTarget ? `Grade "${gradeTarget.milestone.title}" — ${gradeTarget.kind === 'guide' ? 'Guide' : 'Presentation'} marks` : ''}
        size="lg"
      >
        {gradeTarget && !rubric && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <Alert variant="info">
              Rubrics have no list endpoint yet. Enter a rubric ID — the easiest source is an existing
              mark&apos;s rubric ID, or ask the coordinator for the seeded rubric ID.
            </Alert>
            <div className="form-group">
              <label className="form-label">Rubric ID *</label>
              <input
                type="text"
                className="form-input"
                value={rubricInput}
                onChange={(e) => setRubricInput(e.target.value)}
                placeholder="MongoDB ObjectId of the rubric"
              />
            </div>
            {rubricError && <Alert variant="error">{rubricError}</Alert>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <Button variant="outline" onClick={() => setGradeTarget(null)}>Cancel</Button>
              <Button variant="primary" onClick={loadRubricFromId}>Load Rubric</Button>
            </div>
          </div>
        )}

        {gradeTarget && rubric && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <RubricForm
              rubric={rubric}
              initialScores={scoreObj}
              onChange={setScoreObj}
            />
            <div className="form-group">
              <label className="form-label">Feedback (optional)</label>
              <textarea
                className="form-input"
                rows={3}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Comments for the team"
              />
            </div>
            {error && <Alert variant="error">{error}</Alert>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <Button variant="outline" onClick={() => setGradeTarget(null)}>Cancel</Button>
              <Button variant="primary" loading={submitting} onClick={handleSubmitGrade}>
                Submit Marks
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
