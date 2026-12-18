import { useState } from 'react'

export default function RubricForm({ rubric, initialScores = {}, onChange, readOnly = false }) {
  const [scores, setScores] = useState(initialScores)
  const [errors, setErrors] = useState({})

  const handleScoreChange = (criterionId, value) => {
    const numValue = value === '' ? null : parseFloat(value)
    const newScores = { ...scores, [criterionId]: numValue }
    setScores(newScores)
    setErrors(prev => {
      const next = { ...prev }
      if (numValue !== null) {
        const criterion = rubric.criteria.find(c => c._id === criterionId || c.id === criterionId)
        if (criterion) {
          if (numValue < 0) next[criterionId] = 'Score cannot be negative'
          else if (numValue > criterion.maxMarks) next[criterionId] = `Max score is ${criterion.maxMarks}`
          else delete next[criterionId]
        }
      } else {
        delete next[criterionId]
      }
      return next
    })
    if (onChange) onChange(newScores)
  }

  const totalScore = Object.values(scores).reduce((sum, v) => sum + (v || 0), 0)
  const isValid = Object.keys(errors).length === 0 && rubric.criteria.every(c => scores[c._id || c.id] !== null && scores[c._id || c.id] !== undefined)

  return (
    <div className="rubric-form">
      <div className="rubric-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.5rem', borderBottom: '1px solid var(--gray-200)' }}>
        <h3 style={{ margin: 0 }}>{rubric.name}</h3>
        <span className="badge badge-primary">Total: {rubric.totalMarks}</span>
      </div>
      <div className="rubric-criteria" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {rubric.criteria.map((criterion, index) => {
          const criterionId = criterion._id || criterion.id || index
          const score = scores[criterionId]
          const error = errors[criterionId]
          return (
            <div key={criterionId} className="rubric-criterion" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <div style={{ flex: '1', minWidth: '200px' }}>
                <label className="form-label" style={{ display: 'block', marginBottom: '0.25rem' }}>
                  {criterion.label}
                </label>
                <small style={{ color: 'var(--gray-500)' }}>Max: {criterion.maxMarks}</small>
              </div>
              {!readOnly && (
                <input
                  type="number"
                  min="0"
                  max={criterion.maxMarks}
                  step="0.5"
                  value={score !== null && score !== undefined ? score : ''}
                  onChange={(e) => handleScoreChange(criterionId, e.target.value)}
                  className={`form-input ${error ? 'input-error' : ''}`}
                  style={{ width: '100px' }}
                  disabled={readOnly}
                />
              )}
              {readOnly && score !== null && score !== undefined && (
                <span className="badge badge-success" style={{ fontSize: '1rem', padding: '0.375rem 0.75rem' }}>{score}/{criterion.maxMarks}</span>
              )}
              {readOnly && (score === null || score === undefined) && (
                <span className="badge badge-gray" style={{ fontSize: '1rem', padding: '0.375rem 0.75rem' }}>Not graded</span>
              )}
              {error && <span className="form-error" style={{ color: 'var(--danger-color, #dc3545)', fontSize: '0.75rem' }}>{error}</span>}
            </div>
          )
        })}
      </div>
      <div className="rubric-total" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--gray-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>Total Score: {totalScore} / {rubric.totalMarks}</strong>
        {!readOnly && !isValid && rubric.criteria.length > 0 && (
          <span className="badge badge-warning">Complete all criteria</span>
        )}
      </div>
    </div>
  )
}