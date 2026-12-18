import { useState, useEffect } from 'react'
import api from '../services/api.js'

export default function MilestoneForm({ teamId, onSuccess, onClose, initialData = {}, editing = false }) {
  const [formData, setFormData] = useState({
    title: '',
    order: 1,
    dueDate: '',
    submissionLink: '',
    ...initialData,
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [templates, setTemplates] = useState([])

  useEffect(() => {
    if (!editing) fetchTemplates()
  }, [editing])

  const fetchTemplates = async () => {
    try {
      const res = await api.get('/milestones/templates')
      setTemplates(res.data)
    } catch (err) {
      console.error('Failed to fetch templates:', err)
    }
  }

  const handleTemplateSelect = (template) => {
    if (template.milestones && template.milestones.length > 0) {
      const milestone = template.milestones[0]
      setFormData(prev => ({
        ...prev,
        title: milestone.title,
        order: milestone.order,
        dueDate: milestone.defaultDueDate ? new Date(milestone.defaultDueDate).toISOString().split('T')[0] : '',
      }))
    }
  }

  const validate = () => {
    const newErrors = {}
    if (!editing) {
      if (!formData.title.trim()) newErrors.title = 'Title is required'
      if (!formData.order || formData.order < 1) newErrors.order = 'Order must be >= 1'
      if (!formData.dueDate) newErrors.dueDate = 'Due date is required'
    }
    if (!formData.submissionLink.trim()) {
      newErrors.submissionLink = 'Submission link is required'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      if (editing) {
        await api.put(`/milestones/${initialData._id}/status`, {
          status: 'submitted',
          submissionLink: formData.submissionLink.trim(),
        })
      } else {
        await api.post('/milestones/submit', { teamId, ...formData })
      }
      if (onSuccess) onSuccess()
      if (onClose) onClose()
    } catch (err) {
      const message = err.response?.data?.error || err.response?.data?.message || 'Failed to save milestone'
      setErrors({ submit: message })
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: name === 'order' ? parseInt(value) || 1 : value,
    }))
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: null }))
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {templates.length > 0 && !editing && (
        <div className="form-group">
          <label className="form-label">Use Template (optional)</label>
          <select
            className="form-input"
            onChange={(e) => {
              const idx = parseInt(e.target.value)
              if (idx >= 0) handleTemplateSelect(templates[idx])
            }}
          >
            <option value="-1">-- Select a template --</option>
            {templates.map((t, i) => (
              <option key={t._id} value={i}>{t.name}</option>
            ))}
          </select>
        </div>
      )}

      <div className="form-group">
        <label className="form-label">Milestone Title *</label>
        <input
          type="text"
          name="title"
          value={formData.title}
          onChange={handleChange}
          className={`form-input ${errors.title ? 'input-error' : ''}`}
          placeholder="e.g., Literature Review, System Design, Implementation"
          disabled={editing}
        />
        {errors.title && <span className="form-error">{errors.title}</span>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div className="form-group">
          <label className="form-label">Order *</label>
          <input
            type="number"
            name="order"
            value={formData.order}
            onChange={handleChange}
            className={`form-input ${errors.order ? 'input-error' : ''}`}
            min="1"
            disabled={editing}
          />
          {errors.order && <span className="form-error">{errors.order}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Due Date *</label>
          <input
            type="date"
            name="dueDate"
            value={formData.dueDate}
            onChange={handleChange}
            className={`form-input ${errors.dueDate ? 'input-error' : ''}`}
            disabled={editing}
          />
          {errors.dueDate && <span className="form-error">{errors.dueDate}</span>}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Submission Link *</label>
        <input
          type="url"
          name="submissionLink"
          value={formData.submissionLink}
          onChange={handleChange}
          className={`form-input ${errors.submissionLink ? 'input-error' : ''}`}
          placeholder="https://github.com/... or https://drive.google.com/..."
        />
        {errors.submissionLink && <span className="form-error">{errors.submissionLink}</span>}
        <small style={{ color: 'var(--gray-600)' }}>GitHub repo, Google Drive, or any accessible link</small>
      </div>

      {errors.submit && <div className="alert alert-error">{errors.submit}</div>}

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        {onClose && (
          <button type="button" onClick={onClose} className="btn btn-outline" disabled={loading}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Saving...' : 'Submit Milestone'}
        </button>
      </div>
    </form>
  )
}