import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, MilestoneCard, MilestoneForm, Modal, Button, Alert, Tabs } from '../components'

export default function Milestones() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('milestones')
  const [milestones, setMilestones] = useState([])
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showSubmitModal, setShowSubmitModal] = useState(false)
  const [selectedMilestone, setSelectedMilestone] = useState(null)
  const [showTemplateModal, setShowTemplateModal] = useState(false)
  const [templateForm, setTemplateForm] = useState({ name: '', milestones: [{ title: '', order: 1, defaultDueDate: '' }] })

  const fetchData = async () => {
    try {
      setLoading(true)
      if (user?.role === 'coordinator') {
        const [teamsRes, templatesRes] = await Promise.all([
          api.get('/teams'),
          api.get('/milestones/templates'),
        ])
        setTemplates(templatesRes.data)
        // Fetch all teams' milestones for coordinator view
        const allMilestones = []
        for (const team of teamsRes.data) {
          try {
            const mRes = await api.get(`/milestones/team/${team._id}`)
            allMilestones.push(...mRes.data.map(m => ({ ...m, teamName: team.name, teamId: team._id })))
          } catch (e) {
            // Team might not have milestones
          }
        }
        setMilestones(allMilestones)
      } else if (user?.role === 'faculty') {
        const teamsRes = await api.get('/teams')
        const guidedTeams = teamsRes.data.filter(t => t.guide?._id === user._id)
        const allMilestones = []
        for (const team of guidedTeams) {
          try {
            const mRes = await api.get(`/milestones/team/${team._id}`)
            allMilestones.push(...mRes.data.map(m => ({ ...m, teamName: team.name, teamId: team._id })))
          } catch (e) {}
        }
        setMilestones(allMilestones)
      } else {
        // Student - get their team
        const teamsRes = await api.get('/teams')
        const myTeam = teamsRes.data.find(t => t.members?.some(m => m._id === user._id))
        if (myTeam) {
          const mRes = await api.get(`/milestones/team/${myTeam._id}`)
          setMilestones(mRes.data.map(m => ({ ...m, teamName: myTeam.name, teamId: myTeam._id })))
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load milestones')
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (milestoneId) => {
    try {
      await api.put(`/milestones/${milestoneId}/approve-reject`, { action: 'approve' })
      fetchData()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to approve milestone')
    }
  }

  const handleReject = async (milestoneId) => {
    try {
      await api.put(`/milestones/${milestoneId}/approve-reject`, { action: 'reject' })
      fetchData()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reject milestone')
    }
  }

  const handleGrade = (milestoneId) => {
    navigate(`/grading?milestone=${milestoneId}`)
  }

  const handleSubmitMilestone = (milestone) => {
    setSelectedMilestone(milestone)
    setShowSubmitModal(true)
  }

  const handleSubmitted = () => {
    setShowSubmitModal(false)
    setSelectedMilestone(null)
    fetchData()
  }

  const handleCreateTemplate = async () => {
    try {
      await api.post('/milestones/templates', templateForm)
      setShowTemplateModal(false)
      setTemplateForm({ name: '', milestones: [{ title: '', order: 1, defaultDueDate: '' }] })
      fetchData()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create template')
    }
  }

  const addTemplateMilestone = () => {
    setTemplateForm(prev => ({
      ...prev,
      milestones: [...prev.milestones, { title: '', order: prev.milestones.length + 1, defaultDueDate: '' }]
    }))
  }

  const removeTemplateMilestone = (index) => {
    setTemplateForm(prev => ({
      ...prev,
      milestones: prev.milestones.filter((_, i) => i !== index).map((m, i) => ({ ...m, order: i + 1 }))
    }))
  }

  const updateTemplateMilestone = (index, field, value) => {
    setTemplateForm(prev => ({
      ...prev,
      milestones: prev.milestones.map((m, i) => i === index ? { ...m, [field]: value } : m)
    }))
  }

  useEffect(() => {
    fetchData()
  }, [user])

  const isStudent = user?.role === 'student'
  const isFaculty = user?.role === 'faculty'
  const isCoordinator = user?.role === 'coordinator'

  const canSubmit = isStudent
  const canApprove = isFaculty || isCoordinator
  const canManageTemplates = isCoordinator

  if (loading) {
    return (
      <div className="app">
        <Navbar />
        <div className="loading" style={{ padding: '2rem', textAlign: 'center' }}>
          <div className="spinner"></div>
          <p style={{ marginTop: '0.5rem', color: 'var(--gray-600)' }}>Loading milestones...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <Navbar />
      <PageHeader
        title="Milestones"
        subtitle={
          isStudent ? 'Track and submit your milestone deliverables' :
          isFaculty ? 'Review milestones for teams you guide' :
          'Manage milestone templates and view all submissions'
        }
      />

      {error && <Alert variant="error" style={{ marginBottom: '1rem' }}>{error}</Alert>}

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'milestones', label: 'Milestones' },
          ...(canManageTemplates ? [{ id: 'templates', label: 'Templates' }] : [])
        ]}
      />

      {activeTab === 'milestones' && (
        <div>
          {milestones.length === 0 ? (
            <Card>
              <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
                <div className="empty-state-icon" style={{ fontSize: '3rem' }}>📋</div>
                <h3 style={{ margin: '1rem 0 0.5rem' }}>No milestones found</h3>
                <p style={{ color: 'var(--gray-600)' }}>
                  {isStudent ? 'Your team has no milestones yet. Ask your coordinator to set them up.' :
                   isFaculty ? 'No milestones for teams you guide.' :
                   'No milestones across all teams.'}
                </p>
              </div>
            </Card>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {milestones.map(milestone => (
                <MilestoneCard
                  key={milestone._id}
                  milestone={milestone}
                  showActions={canApprove && (milestone.status === 'submitted' || milestone.status === 'approved')}
                  onAction={{ approve: handleApprove, reject: handleReject, grade: handleGrade }}
                  isStudent={isStudent}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'templates' && canManageTemplates && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0 }}>Milestone Templates</h2>
            <Button variant="primary" onClick={() => setShowTemplateModal(true)}>Create Template</Button>
          </div>
          {templates.length === 0 ? (
            <Card>
              <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
                <div className="empty-state-icon" style={{ fontSize: '3rem' }}>📋</div>
                <h3 style={{ margin: '1rem 0 0.5rem' }}>No templates yet</h3>
                <p style={{ color: 'var(--gray-600)' }}>Create a milestone template to standardize deliverables across teams.</p>
              </div>
            </Card>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {templates.map(template => (
                <Card key={template._id} title={template.name}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {template.milestones.map((m, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem', background: 'var(--gray-50)', borderRadius: 'var(--radius)' }}>
                        <span className="badge badge-primary" style={{ minWidth: '2rem', textAlign: 'center' }}>M{m.order}</span>
                        <span style={{ flex: 1 }}>{m.title}</span>
                        {m.defaultDueDate && <span style={{ color: 'var(--gray-600)' }}>Due: {new Date(m.defaultDueDate).toLocaleDateString()}</span>}
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal isOpen={showSubmitModal} onClose={() => { setShowSubmitModal(false); setSelectedMilestone(null) }} title="Submit Milestone" size="lg">
        {selectedMilestone && (
          <MilestoneForm
            teamId={selectedMilestone.teamId}
            onSuccess={handleSubmitted}
            onClose={() => { setShowSubmitModal(false); setSelectedMilestone(null) }}
            initialData={{ _id: selectedMilestone._id, title: selectedMilestone.title, order: selectedMilestone.order, dueDate: selectedMilestone.dueDate ? new Date(selectedMilestone.dueDate).toISOString().split('T')[0] : '' }}
            editing={true}
          />
        )}
      </Modal>

      <Modal isOpen={showTemplateModal} onClose={() => setShowTemplateModal(false)} title="Create Milestone Template" size="lg">
        <form onSubmit={(e) => { e.preventDefault(); handleCreateTemplate() }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Template Name *</label>
            <input
              type="text"
              value={templateForm.name}
              onChange={(e) => setTemplateForm(prev => ({ ...prev, name: e.target.value }))}
              className="form-input"
              placeholder="e.g., Final Year Project Milestones"
              required
            />
          </div>

          <div style={{ marginBottom: '0.5rem' }}>
            <label className="form-label">Milestones</label>
            {templateForm.milestones.map((m, i) => (
              <div key={i} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="hidden"
                  value={m.order}
                  onChange={(e) => updateTemplateMilestone(i, 'order', parseInt(e.target.value) || i + 1)}
                />
                <span className="badge badge-primary" style={{ minWidth: '2rem', textAlign: 'center' }}>M{m.order}</span>
                <input
                  type="text"
                  value={m.title}
                  onChange={(e) => updateTemplateMilestone(i, 'title', e.target.value)}
                  className="form-input"
                  placeholder="Milestone title"
                  style={{ flex: 1, minWidth: '200px' }}
                  required
                />
                <input
                  type="date"
                  value={m.defaultDueDate}
                  onChange={(e) => updateTemplateMilestone(i, 'defaultDueDate', e.target.value)}
                  className="form-input"
                  style={{ width: '180px' }}
                />
                <Button variant="danger" size="sm" onClick={() => removeTemplateMilestone(i)} disabled={templateForm.milestones.length <= 1}>Remove</Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={addTemplateMilestone}>+ Add Milestone</Button>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setShowTemplateModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit">Create Template</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}