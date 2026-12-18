import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, MilestoneCard, MilestoneForm, Modal, Button, Alert, Tabs } from '../components'

const EMPTY_TEMPLATE = { name: '', milestones: [{ title: '', order: 1, defaultDueDate: '' }] }

export default function Milestones() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('milestones')
  const [milestones, setMilestones] = useState([])
  const [templates, setTemplates] = useState([])
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showSubmitModal, setShowSubmitModal] = useState(false)
  const [selectedMilestone, setSelectedMilestone] = useState(null)

  // Template create/edit state
  const [showTemplateModal, setShowTemplateModal] = useState(false)
  const [editingTemplateId, setEditingTemplateId] = useState(null)
  const [templateForm, setTemplateForm] = useState(EMPTY_TEMPLATE)

  // Apply template state
  const [showApplyModal, setShowApplyModal] = useState(false)
  const [applyTemplate, setApplyTemplate] = useState(null)
  const [selectedTeamId, setSelectedTeamId] = useState('')
  const [applying, setApplying] = useState(false)

  const fetchData = async () => {
    try {
      setLoading(true)
      setError('')
      if (user?.role === 'coordinator') {
        const [teamsRes, templatesRes] = await Promise.all([
          api.get('/teams'),
          api.get('/milestones/templates?all=true'),
        ])
        setTeams(teamsRes.data)
        setTemplates(templatesRes.data)
        const allMilestones = []
        for (const team of teamsRes.data) {
          try {
            const mRes = await api.get(`/milestones/team/${team._id}`)
            allMilestones.push(...mRes.data.map(m => ({ ...m, teamName: team.name, teamId: team._id })))
          } catch (e) {}
        }
        setMilestones(allMilestones)
      } else if (user?.role === 'faculty') {
        const teamsRes = await api.get('/teams')
        setTeams(teamsRes.data)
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
        const teamsRes = await api.get('/teams')
        setTeams(teamsRes.data)
        const myTeam = teamsRes.data.find(t => t.members?.some(m => m._id === user._id))
        if (myTeam) {
          const mRes = await api.get(`/milestones/team/${myTeam._id}`)
          setMilestones(mRes.data.map(m => ({ ...m, teamName: myTeam.name, teamId: myTeam._id })))
        } else {
          setMilestones([])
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
    setSuccess('Milestone submitted successfully')
    fetchData()
  }

  const openCreateTemplate = () => {
    setEditingTemplateId(null)
    setTemplateForm(EMPTY_TEMPLATE)
    setShowTemplateModal(true)
  }

  const openEditTemplate = (template) => {
    setEditingTemplateId(template._id)
    setTemplateForm({
      name: template.name,
      milestones: template.milestones.map((m, i) => ({
        title: m.title,
        order: m.order || i + 1,
        defaultDueDate: m.defaultDueDate ? new Date(m.defaultDueDate).toISOString().split('T')[0] : '',
      })),
    })
    setShowTemplateModal(true)
  }

  const handleSaveTemplate = async () => {
    try {
      setError('')
      if (editingTemplateId) {
        await api.put(`/milestones/templates/${editingTemplateId}`, templateForm)
        setSuccess('Template updated')
      } else {
        await api.post('/milestones/templates', templateForm)
        setSuccess('Template created')
      }
      setShowTemplateModal(false)
      setEditingTemplateId(null)
      setTemplateForm(EMPTY_TEMPLATE)
      fetchData()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save template')
    }
  }

  const handleToggleTemplate = async (templateId) => {
    try {
      setError('')
      await api.patch(`/milestones/templates/${templateId}/toggle`)
      fetchData()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update template status')
    }
  }

  const openApplyModal = (template) => {
    setApplyTemplate(template)
    setSelectedTeamId('')
    setShowApplyModal(true)
  }

  const handleApplyTemplate = async () => {
    if (!selectedTeamId || !applyTemplate) return
    try {
      setApplying(true)
      setError('')
      await api.post('/milestones/apply-template', {
        teamId: selectedTeamId,
        templateId: applyTemplate._id,
      })
      setShowApplyModal(false)
      setApplyTemplate(null)
      setSelectedTeamId('')
      setSuccess('Template applied to team')
      fetchData()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to apply template')
    } finally {
      setApplying(false)
    }
  }

  const addTemplateMilestone = () => {
    setTemplateForm(prev => ({
      ...prev,
      milestones: [...prev.milestones, { title: '', order: prev.milestones.length + 1, defaultDueDate: '' }],
    }))
  }

  const removeTemplateMilestone = (index) => {
    setTemplateForm(prev => ({
      ...prev,
      milestones: prev.milestones.filter((_, i) => i !== index).map((m, i) => ({ ...m, order: i + 1 })),
    }))
  }

  const updateTemplateMilestone = (index, field, value) => {
    setTemplateForm(prev => ({
      ...prev,
      milestones: prev.milestones.map((m, i) => i === index ? { ...m, [field]: value } : m),
    }))
  }

  useEffect(() => {
    if (user) fetchData()
  }, [user])

  const isStudent = user?.role === 'student'
  const isFaculty = user?.role === 'faculty'
  const isCoordinator = user?.role === 'coordinator'
  const canApprove = isFaculty || isCoordinator
  const canManageTemplates = isCoordinator
  const approvedTeams = teams.filter(t => t.status === 'approved')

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
      {success && <Alert variant="success" style={{ marginBottom: '1rem' }}>{success}</Alert>}

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'milestones', label: 'Milestones' },
          ...(canManageTemplates ? [{ id: 'templates', label: 'Templates' }] : []),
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
                  {isStudent ? 'Your team has no milestones yet. Ask your coordinator to apply a template.' :
                   isFaculty ? 'No milestones for teams you guide.' :
                   'No milestones across all teams. Apply a template from the Templates tab.'}
                </p>
              </div>
            </Card>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {milestones.map(milestone => {
                const studentCanSubmit = isStudent && ['not_started', 'in_progress', 'rejected'].includes(milestone.status)
                return (
                  <div key={milestone._id}>
                    <MilestoneCard
                      milestone={milestone}
                      showActions={canApprove && (milestone.status === 'submitted' || milestone.status === 'approved')}
                      onAction={{ approve: handleApprove, reject: handleReject, grade: handleGrade }}
                      isStudent={isStudent}
                    />
                    {studentCanSubmit && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-0.5rem', marginBottom: '0.5rem' }}>
                        <Button variant="primary" size="sm" onClick={() => handleSubmitMilestone(milestone)}>
                          {milestone.status === 'rejected' ? 'Resubmit Milestone' : 'Submit Milestone'}
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'templates' && canManageTemplates && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0 }}>Milestone Templates</h2>
            <Button variant="primary" onClick={openCreateTemplate}>Create Template</Button>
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <span className={`badge ${template.isActive ? 'badge-success' : 'badge-gray'}`}>
                      {template.isActive ? 'Active' : 'Inactive'}
                    </span>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {template.isActive && (
                        <Button variant="primary" size="sm" onClick={() => openApplyModal(template)}>
                          Apply to Team
                        </Button>
                      )}
                      <Button variant="outline" size="sm" onClick={() => openEditTemplate(template)}>
                        Edit
                      </Button>
                      <Button variant={template.isActive ? 'danger' : 'success'} size="sm" onClick={() => handleToggleTemplate(template._id)}>
                        {template.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {template.milestones.map((m, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem', background: 'var(--gray-50)', borderRadius: 'var(--radius)' }}>
                        <span className="badge badge-primary" style={{ minWidth: '2rem', textAlign: 'center' }}>M{m.order}</span>
                        <span style={{ flex: 1 }}>{m.title}</span>
                        {m.defaultDueDate && (
                          <span style={{ color: 'var(--gray-600)' }}>Due: {new Date(m.defaultDueDate).toLocaleDateString()}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={showSubmitModal}
        onClose={() => { setShowSubmitModal(false); setSelectedMilestone(null) }}
        title="Submit Milestone"
        size="lg"
      >
        {selectedMilestone && (
          <MilestoneForm
            teamId={selectedMilestone.teamId}
            onSuccess={handleSubmitted}
            onClose={() => { setShowSubmitModal(false); setSelectedMilestone(null) }}
            initialData={{
              _id: selectedMilestone._id,
              title: selectedMilestone.title,
              order: selectedMilestone.order,
              dueDate: selectedMilestone.dueDate ? new Date(selectedMilestone.dueDate).toISOString().split('T')[0] : '',
              submissionLink: selectedMilestone.submissionLink || '',
            }}
            editing={true}
          />
        )}
      </Modal>

      <Modal
        isOpen={showTemplateModal}
        onClose={() => setShowTemplateModal(false)}
        title={editingTemplateId ? 'Edit Milestone Template' : 'Create Milestone Template'}
        size="lg"
      >
        <form onSubmit={(e) => { e.preventDefault(); handleSaveTemplate() }} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Template Name *</label>
            <input
              type="text"
              value={templateForm.name}
              onChange={(e) => setTemplateForm(prev => ({ ...prev, name: e.target.value }))}
              className="form-input"
              placeholder="e.g., Standard Final-Year Project"
              required
            />
          </div>

          <div style={{ marginBottom: '0.5rem' }}>
            <label className="form-label">Milestones</label>
            {templateForm.milestones.map((m, i) => (
              <div key={i} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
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
                  required
                />
                <Button variant="danger" size="sm" type="button" onClick={() => removeTemplateMilestone(i)} disabled={templateForm.milestones.length <= 1}>
                  Remove
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" type="button" onClick={addTemplateMilestone}>+ Add Milestone</Button>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <Button variant="outline" type="button" onClick={() => setShowTemplateModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit">{editingTemplateId ? 'Save Changes' : 'Create Template'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={showApplyModal}
        onClose={() => { setShowApplyModal(false); setApplyTemplate(null); setSelectedTeamId('') }}
        title={`Apply "${applyTemplate?.name || 'Template'}" to Team`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {approvedTeams.length === 0 ? (
            <p style={{ color: 'var(--gray-600)' }}>No approved teams available.</p>
          ) : (
            <div className="form-group">
              <label className="form-label">Select Approved Team *</label>
              <select
                className="form-input"
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
              >
                <option value="">-- Select a team --</option>
                {approvedTeams.map(t => (
                  <option key={t._id} value={t._id}>{t.name} {t.title ? `— ${t.title}` : ''}</option>
                ))}
              </select>
            </div>
          )}
          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setShowApplyModal(false)}>Cancel</Button>
            <Button variant="primary" disabled={!selectedTeamId || applying} onClick={handleApplyTemplate}>
              {applying ? 'Applying...' : 'Apply Template'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}