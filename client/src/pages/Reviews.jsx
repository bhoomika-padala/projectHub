import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, Button, Alert, Modal } from '../components'

const emptyForm = {
  teamId: '',
  milestoneId: '',
  milestoneOrder: 1,
  milestoneTitle: '',
  date: '',
  time: '',
  venue: '',
}

export default function Reviews() {
  const { user } = useAuth()
  const [reviews, setReviews] = useState([])
  const [teams, setTeams] = useState([])
  const [teamMilestones, setTeamMilestones] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const isCoordinator = user?.role === 'coordinator'
  const approvedTeams = teams.filter(t => t.status === 'approved')

  const fetchData = async () => {
    try {
      setLoading(true)
      setError('')
      const requests = [api.get('/reviews')]
      if (isCoordinator) requests.push(api.get('/teams'))
      const [reviewsRes, teamsRes] = await Promise.all(requests)
      setReviews(reviewsRes.data)
      if (teamsRes) setTeams(teamsRes.data)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load reviews')
    } finally {
      setLoading(false)
    }
  }

  const handleTeamChange = async (teamId) => {
    setForm(prev => ({ ...prev, teamId, milestoneId: '', milestoneOrder: 1, milestoneTitle: '' }))
    setTeamMilestones([])
    if (!teamId) return
    try {
      const res = await api.get(`/milestones/team/${teamId}`)
      setTeamMilestones(res.data)
    } catch {
      setTeamMilestones([])
    }
  }

  const handleMilestoneChange = (milestoneId) => {
    const selected = teamMilestones.find(m => m._id === milestoneId)
    if (selected) {
      setForm(prev => ({
        ...prev,
        milestoneId: selected._id,
        milestoneOrder: selected.order,
        milestoneTitle: selected.title,
      }))
    } else {
      setForm(prev => ({ ...prev, milestoneId: '' }))
    }
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm)
    setTeamMilestones([])
    setFormError('')
    setShowModal(true)
  }

  const openEdit = (review) => {
    setEditingId(review._id)
    setForm({
      teamId: review.team?._id || '',
      milestoneId: review.milestone?._id || '',
      milestoneOrder: review.milestoneOrder,
      milestoneTitle: review.milestoneTitle,
      date: review.date ? new Date(review.date).toISOString().split('T')[0] : '',
      time: review.time,
      venue: review.venue,
    })
    setTeamMilestones([])
    setFormError('')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      if (editingId) {
        await api.put(`/reviews/${editingId}`, {
          milestoneTitle: form.milestoneTitle,
          date: form.date,
          time: form.time,
          venue: form.venue,
        })
      } else {
        await api.post('/reviews', {
          teamId: form.teamId,
          milestoneId: form.milestoneId || undefined,
          milestoneOrder: parseInt(form.milestoneOrder),
          milestoneTitle: form.milestoneTitle,
          date: form.date,
          time: form.time,
          venue: form.venue,
        })
      }
      setShowModal(false)
      fetchData()
    } catch (err) {
      setFormError(err.response?.data?.error || 'Failed to save review')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (reviewId) => {
    setDeletingId(reviewId)
    setError('')
    try {
      await api.delete(`/reviews/${reviewId}`)
      fetchData()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete review')
    } finally {
      setDeletingId(null)
    }
  }

  const updateForm = (field, value) => setForm(prev => ({ ...prev, [field]: value }))

  useEffect(() => {
    if (user) fetchData()
  }, [user])

  if (loading) {
    return (
      <div className="app">
        <Navbar />
        <div className="loading" style={{ padding: '2rem', textAlign: 'center' }}>
          <div className="spinner"></div>
          <p style={{ marginTop: '0.5rem', color: 'var(--gray-600)' }}>Loading reviews...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <Navbar />
      <PageHeader
        title="Reviews"
        subtitle={
          isCoordinator
            ? 'Schedule and manage team milestone review sessions'
            : user?.role === 'faculty'
              ? 'Review sessions for teams assigned to you'
              : 'Your team milestone review sessions'
        }
      />

      {error && <Alert variant="error" style={{ marginBottom: '1rem' }}>{error}</Alert>}

      {isCoordinator && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
          <Button variant="primary" onClick={openCreate}>Schedule Review</Button>
        </div>
      )}

      {reviews.length === 0 ? (
        <Card>
          <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="empty-state-icon" style={{ fontSize: '3rem' }}>📝</div>
            <h3 style={{ margin: '1rem 0 0.5rem' }}>No review sessions</h3>
            <p style={{ color: 'var(--gray-600)' }}>
              {isCoordinator
                ? 'Schedule a review session for an approved team and milestone.'
                : 'No review sessions have been scheduled yet.'}
            </p>
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {reviews.map(review => (
            <Card key={review._id} title={`M${review.milestoneOrder} · ${review.milestoneTitle}`}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {review.team?.name && (
                  <div style={{ fontWeight: 600 }}>
                    Team: {review.team.name}
                    {review.team.title ? ` — ${review.team.title}` : ''}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                  <span>📅 {new Date(review.date).toLocaleDateString()}</span>
                  <span>🕐 {review.time}</span>
                  <span>📍 {review.venue}</span>
                </div>
                {review.createdBy?.name && (
                  <span style={{ color: 'var(--gray-600)', fontSize: '0.875rem' }}>
                    Scheduled by {review.createdBy.name}
                  </span>
                )}
                {isCoordinator && (
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <Button variant="outline" size="sm" onClick={() => openEdit(review)}>Edit</Button>
                    <Button variant="danger" size="sm" loading={deletingId === review._id} onClick={() => handleDelete(review._id)}>Cancel</Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? 'Edit Review Session' : 'Schedule Review Session'}
        size="lg"
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Approved Team *</label>
            <select
              className="form-select"
              value={form.teamId}
              onChange={(e) => handleTeamChange(e.target.value)}
              required
              disabled={!!editingId}
            >
              <option value="">Select an approved team</option>
              {approvedTeams.map(t => (
                <option key={t._id} value={t._id}>
                  {t.name}{t.title ? ` — ${t.title}` : ''}
                </option>
              ))}
            </select>
          </div>

          {!editingId && teamMilestones.length > 0 && (
            <div className="form-group">
              <label className="form-label">Milestone *</label>
              <select
                className="form-select"
                value={form.milestoneId}
                onChange={(e) => handleMilestoneChange(e.target.value)}
                required
              >
                <option value="">Select a milestone</option>
                {teamMilestones.map(m => (
                  <option key={m._id} value={m._id}>
                    M{m.order} · {m.title} ({m.status})
                  </option>
                ))}
              </select>
            </div>
          )}

          {!editingId && form.teamId && teamMilestones.length === 0 && (
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ width: '140px' }}>
                <label className="form-label">Milestone # *</label>
                <input
                  type="number"
                  min="1"
                  className="form-input"
                  value={form.milestoneOrder}
                  onChange={(e) => updateForm('milestoneOrder', e.target.value)}
                  required
                />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Milestone Title *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.milestoneTitle}
                  onChange={(e) => updateForm('milestoneTitle', e.target.value)}
                  placeholder="e.g., Literature Review"
                  required
                />
              </div>
            </div>
          )}

          {editingId && (
            <div className="form-group">
              <label className="form-label">Milestone Title *</label>
              <input
                type="text"
                className="form-input"
                value={form.milestoneTitle}
                onChange={(e) => updateForm('milestoneTitle', e.target.value)}
                required
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <div className="form-group" style={{ flex: 1, minWidth: '180px' }}>
              <label className="form-label">Date *</label>
              <input
                type="date"
                className="form-input"
                value={form.date}
                onChange={(e) => updateForm('date', e.target.value)}
                required
              />
            </div>
            <div className="form-group" style={{ flex: 1, minWidth: '180px' }}>
              <label className="form-label">Time *</label>
              <input
                type="time"
                className="form-input"
                value={form.time}
                onChange={(e) => updateForm('time', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Venue *</label>
            <input
              type="text"
              className="form-input"
              value={form.venue}
              onChange={(e) => updateForm('venue', e.target.value)}
              placeholder="e.g., Seminar Hall B"
              required
            />
          </div>

          {formError && <Alert variant="error">{formError}</Alert>}

          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <Button variant="outline" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>
              {editingId ? 'Save Changes' : 'Schedule Review'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}