import { useState } from 'react'
import api from '../services/api.js'

export default function TeamForm({ onSuccess, onClose, initialData = {}, editing = false }) {
  const [formData, setFormData] = useState({
    name: '',
    branch: '',
    year: 1,
    title: '',
    abstract: '',
    memberIds: [],
    ...initialData,
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [availableUsers, setAvailableUsers] = useState([])

  const fetchAvailableUsers = async () => {
    try {
      // Try to get all users - might need a dedicated endpoint
      const res = await api.get('/users/all') // This endpoint may not exist yet
      setAvailableUsers(res.data.filter(u => u.role === 'student' && u._id !== initialData._id))
    } catch (err) {
      // Fallback: empty array, user will enter IDs manually
      console.log('Could not fetch users for member selection')
    }
  }

  const validate = () => {
    const newErrors = {}
    if (!formData.name.trim()) newErrors.name = 'Team name is required'
    if (!formData.branch.trim()) newErrors.branch = 'Branch is required'
    if (!formData.year || formData.year < 1 || formData.year > 5) newErrors.year = 'Year must be 1-5'
    if (formData.memberIds.length > 3) newErrors.memberIds = 'Maximum 3 additional members (4 total including you)'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      if (editing) {
        await api.put(`/teams/${initialData._id}`, formData)
      } else {
        await api.post('/teams/create', formData)
      }
      if (onSuccess) onSuccess()
      if (onClose) onClose()
    } catch (err) {
      const message = err.response?.data?.error || err.response?.data?.message || 'Failed to save team'
      setErrors({ submit: message })
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: name === 'year' ? parseInt(value) || 1 : value,
    }))
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: null }))
  }

  const toggleMember = (userId) => {
    setFormData(prev => ({
      ...prev,
      memberIds: prev.memberIds.includes(userId)
        ? prev.memberIds.filter(id => id !== userId)
        : [...prev.memberIds, userId],
    }))
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="form-group">
        <label className="form-label">Team Name *</label>
        <input
          type="text"
          name="name"
          value={formData.name}
          onChange={handleChange}
          className={`form-input ${errors.name ? 'input-error' : ''}`}
          placeholder="Enter team name"
          disabled={editing}
        />
        {errors.name && <span className="form-error">{errors.name}</span>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <div className="form-group">
          <label className="form-label">Branch *</label>
          <input
            type="text"
            name="branch"
            value={formData.branch}
            onChange={handleChange}
            className={`form-input ${errors.branch ? 'input-error' : ''}`}
            placeholder="e.g., Computer Science"
          />
          {errors.branch && <span className="form-error">{errors.branch}</span>}
        </div>

        <div className="form-group">
          <label className="form-label">Year *</label>
          <select
            name="year"
            value={formData.year}
            onChange={handleChange}
            className={`form-input ${errors.year ? 'input-error' : ''}`}
          >
            {[1, 2, 3, 4, 5].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          {errors.year && <span className="form-error">{errors.year}</span>}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Project Title</label>
        <input
          type="text"
          name="title"
          value={formData.title}
          onChange={handleChange}
          className="form-input"
          placeholder="Project title"
        />
      </div>

      <div className="form-group">
        <label className="form-label">Abstract</label>
        <textarea
          name="abstract"
          value={formData.abstract}
          onChange={handleChange}
          className="form-input"
          rows={3}
          placeholder="Brief description of the project"
        />
      </div>

      <div className="form-group">
        <label className="form-label">Team Members (max 3 additional)</label>
        {availableUsers.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {availableUsers.map(user => (
              <label key={user._id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem', border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', cursor: 'pointer', background: formData.memberIds.includes(user._id) ? 'var(--primary-bg, #e7f1ff)' : 'var(--white)' }}>
                <input
                  type="checkbox"
                  checked={formData.memberIds.includes(user._id)}
                  onChange={() => toggleMember(user._id)}
                />
                <span>{user.name} ({user.rollNumber || user.email})</span>
              </label>
            ))}
          </div>
        ) : (
          <div>
            <p style={{ color: 'var(--gray-600)', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
              User list unavailable. Enter member IDs manually (comma-separated):
            </p>
            <input
              type="text"
              value={formData.memberIds.join(', ')}
              onChange={(e) => setFormData(prev => ({
                ...prev,
                memberIds: e.target.value.split(',').map(id => id.trim()).filter(Boolean)
              }))}
              className="form-input"
              placeholder="user-id-1, user-id-2, user-id-3"
            />
          </div>
        )}
        {errors.memberIds && <span className="form-error">{errors.memberIds}</span>}
      </div>

      {errors.submit && <div className="alert alert-error">{errors.submit}</div>}

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        {onClose && (
          <button type="button" onClick={onClose} className="btn btn-outline" disabled={loading}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Saving...' : (editing ? 'Update Team' : 'Create Team')}
        </button>
      </div>
    </form>
  )
}