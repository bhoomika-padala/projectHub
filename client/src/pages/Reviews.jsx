import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, Button, Alert, Modal } from '../components'

const emptyForm = { templateId: '', milestoneOrder: 1, milestoneTitle: '', date: '', time: '', venue: '' }

export default function Reviews() {
  const { user } = useAuth()
  const [reviews, setReviews] = useState([])
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  const isCoordinator = user?.role === 'coordinator'

  const fetchData = async () => {
    try {
      setLoading(true)
      setError('')
      const requests = [api.get('/reviews')]
      if (isCoordinator) requests.push(api.get('/milestones/templates'))
      const [reviewsRes, templatesRes] = await Promise.all(requests)
      setReviews(reviewsRes.data)
      if (templatesRes) setTemplates(templatesRes.data)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load reviews')
    } finally {
      setLoading(false)
    }
  }

  const openCreate = () => {
    setEditingId(null)
    setForm(emptyForm)
    setFormError('')
    setShowModal(true)
  }

  const openEdit = (review) => {
    setEditingId(review._id)
    setForm({
      templateId: review.template?._id || '',
      milestoneOrder: review.milestoneOrder,
      milestoneTitle: review.milestoneTitle,
      date: review.date ? new Date(review.date).toISOString().split('T')[0] : '',
      time: review.time,
      venue: review.venue,
    })
    setFormError('')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const payload = {
        templateId: form.templateId,
        milestoneOrder: parseInt(form.milestoneOrder),
        milestoneTitle: form.milestoneTitle,
        date: form.date,
        time: form.time,
        venue: form.venue,
      }
      if (editingId) {
        await api.put(`/reviews/${editingId}`, payload)
      } else {
        await api.post('/reviews', payload)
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

  const handleTemplateChange = (templateId) => {
    const template = templates.find(t => t._id === templateId)
    setForm(prev => ({
      ...prev,
      templateId,
      milestoneTitle: template?.milestones?.find(m => m.order === parseInt(prev.milestoneOrder))?.title || prev.milestoneTitle,
    }))
  }

  const handleOrderChange = (order) => {
    const template = templates.find(t => t._id === form.templateId)
    setForm(prev => ({
      ...prev,
      milestoneOrder: order,
      milestoneTitle: template?.milestones?.find(m => m.order === parseInt(order))?.title || prev.milestoneTitle,
    }))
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
        subtitle={isCoordinator ? 'Schedule and manage milestone review sessions' : 'Upcoming milestone review sessions'}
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
                ? 'Schedule a review session against a milestone template.'
                : 'No review sessions have been scheduled yet.'}
            </p>
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {reviews.map(review => (
            <Card key={review._id} title={`M${review.milestoneOrder} · ${review.milestoneTitle}`}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                  <span>📅 {new Date(review.date).toLocaleDateString()}</span>
                  <span>🕐 {review.time}</span>
                  <span>📍 {review.venue}</span>
                </div>
                {review.template?.name && (
                  <span style={{ color: 'var(--gray-600)', fontSize: '0.875rem' }}>
                    Template: {review.template.name}
                  </span>
                )}
                {review.createdBy?.name && (
                  <span style={{ color: 'var(--gray-600)', fontSize: '0.875rem' }}>
                    Scheduled by {review.createdBy.name}
                  </span>
                )}
                {isCoordinator && (
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                    <Button variant="outline" size="sm" onClick={() => openEdit(review)}>Edit</Button>
                    <Button variant="danger" size="sm" loading={deletingId === review._id} onClick={() => handleDelete(review._id)}>Delete</Button>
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
            <label className="form-label">Milestone Template *</label>
            <select
              className="form-select"
              value={form.templateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              required
              disabled={!!editingId}
            >
              <option value="">Select a template</option>
              {templates.map(t => (
                <option key={t._id} value={t._id}>{t.name}</option>
              ))}
            </select>
            {editingId && <small style={{ color: 'var(--gray-500)' }}>Template and milestone cannot change on an existing review.</small>}
          </div>

          <div className="form-group">
            <label className="form-label">Milestone Number *</label>
            <input
              type="number"
              min="1"
              className="form-input"
              value={form.milestoneOrder}
              onChange={(e) => handleOrderChange(e.target.value)}
              required
              disabled={!!editingId}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Milestone Title *</label>
            <input
              type="text"
              className="form-input"
              value={form.milestoneTitle}
              onChange={(e) => updateForm('milestoneTitle', e.target.value)}
              placeholder="e.g., Requirements & Design Review"
              required
            />
          </div>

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
