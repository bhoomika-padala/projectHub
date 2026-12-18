import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, TeamCard, TeamForm, Modal, Button, Alert } from '../components'

export default function Teams() {
  const { user } = useAuth()
  const [teams, setTeams] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingTeam, setEditingTeam] = useState(null)
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [joinCode, setJoinCode] = useState('')
  const [joinLoading, setJoinLoading] = useState(false)
  const [joinError, setJoinError] = useState('')

  // Assign guide modal state
  const [showAssignGuideModal, setShowAssignGuideModal] = useState(false)
  const [assignGuideTeamId, setAssignGuideTeamId] = useState(null)
  const [facultyUsers, setFacultyUsers] = useState([])
  const [selectedGuideId, setSelectedGuideId] = useState('')
  const [assignGuideLoading, setAssignGuideLoading] = useState(false)
  const [assignGuideError, setAssignGuideError] = useState('')

  const fetchTeams = async () => {
    try {
      const res = await api.get('/teams')
      setTeams(res.data)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load teams')
    } finally {
      setLoading(false)
    }
  }

  const fetchFacultyUsers = async () => {
    try {
      const res = await api.get('/users/faculty')
      setFacultyUsers(res.data)
    } catch {
      setFacultyUsers([])
    }
  }

  const handleJoinSubmit = async (e) => {
    e.preventDefault()
    if (!joinCode.trim()) return
    setJoinLoading(true)
    setJoinError('')
    try {
      await api.post('/teams/join', { joinCode: joinCode.toUpperCase() })
      setShowJoinModal(false)
      setJoinCode('')
      fetchTeams()
    } catch (err) {
      setJoinError(err.response?.data?.error || 'Failed to join team')
    } finally {
      setJoinLoading(false)
    }
  }

  const handleTeamCreated = () => {
    setShowCreateModal(false)
    fetchTeams()
  }

  const openEditTeam = (team) => {
    setEditingTeam(team)
    setShowEditModal(true)
  }

  const handleTeamUpdated = () => {
    setShowEditModal(false)
    setEditingTeam(null)
    fetchTeams()
  }

  const handleApprove = async (teamId) => {
    try {
      await api.put(`/teams/${teamId}/approve-reject`, { action: 'approve' })
      fetchTeams()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to approve team')
    }
  }

  const handleReject = async (teamId) => {
    try {
      await api.put(`/teams/${teamId}/approve-reject`, { action: 'reject' })
      fetchTeams()
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reject team')
    }
  }

  const handleAssignGuide = async (teamId) => {
    setAssignGuideTeamId(teamId)
    setSelectedGuideId('')
    setAssignGuideError('')
    await fetchFacultyUsers()
    setShowAssignGuideModal(true)
  }

  const handleAssignGuideSubmit = async () => {
    if (!selectedGuideId) {
      setAssignGuideError('Please select a guide')
      return
    }
    setAssignGuideLoading(true)
    setAssignGuideError('')
    try {
      await api.put(`/teams/${assignGuideTeamId}/assign-guide`, { guideId: selectedGuideId })
      setShowAssignGuideModal(false)
      setAssignGuideTeamId(null)
      fetchTeams()
    } catch (err) {
      setAssignGuideError(err.response?.data?.error || 'Failed to assign guide')
    } finally {
      setAssignGuideLoading(false)
    }
  }

  useEffect(() => {
    fetchTeams()
  }, [])

  const canCreateTeam = user?.role === 'student'
  const canManageTeams = user?.role === 'coordinator'

  return (
    <div className="app">
      <Navbar />
      <PageHeader
        title="Teams"
        subtitle={
          user?.role === 'student'
            ? 'Create or join a project team'
            : user?.role === 'faculty'
              ? 'Teams you are guiding'
              : 'All project teams'
        }
      />

      {(error || joinError) && <Alert variant="error" style={{ marginBottom: '1rem' }}>{error || joinError}</Alert>}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2 style={{ margin: 0 }}>{canManageTeams ? 'All Teams' : 'My Teams'}</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {canCreateTeam && (
            <Button variant="primary" onClick={() => setShowCreateModal(true)}>Create Team</Button>
          )}
          {canCreateTeam && (
            <Button variant="outline" onClick={() => setShowJoinModal(true)}>Join Team</Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="loading" style={{ padding: '2rem', textAlign: 'center' }}>
          <div className="spinner"></div>
          <p style={{ marginTop: '0.5rem', color: 'var(--gray-600)' }}>Loading teams...</p>
        </div>
      ) : teams.length === 0 ? (
        <Card>
          <div className="empty-state" style={{ textAlign: 'center', padding: '3rem' }}>
            <div className="empty-state-icon" style={{ fontSize: '3rem' }}>👥</div>
            <h3 style={{ margin: '1rem 0 0.5rem' }}>{canCreateTeam ? 'No team yet' : 'No teams found'}</h3>
            <p style={{ color: 'var(--gray-600)' }}>
              {canCreateTeam ? 'Create a new team or join an existing one using a join code.' : 'No teams match your role.'}
            </p>
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {teams.map((team) => {
            const canEdit =
              canManageTeams || (canCreateTeam && team.status === 'pending')
            return (
              <div key={team._id}>
                <TeamCard
                  team={team}
                  showGuide={true}
                  showActions={canManageTeams}
                  onAction={{ approve: handleApprove, reject: handleReject, assignGuide: handleAssignGuide }}
                />
                {canEdit && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-0.5rem', marginBottom: '0.5rem' }}>
                    <Button variant="outline" size="sm" onClick={() => openEditTeam(team)}>
                      Edit Project Details
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create New Team" size="lg">
        <TeamForm onSuccess={handleTeamCreated} onClose={() => setShowCreateModal(false)} />
      </Modal>

      <Modal
        isOpen={showEditModal}
        onClose={() => { setShowEditModal(false); setEditingTeam(null) }}
        title="Edit Team & Project Details"
        size="lg"
      >
        {editingTeam && (
          <TeamForm
            editing={true}
            initialData={editingTeam}
            onSuccess={handleTeamUpdated}
            onClose={() => { setShowEditModal(false); setEditingTeam(null) }}
          />
        )}
      </Modal>

      <Modal isOpen={showJoinModal} onClose={() => setShowJoinModal(false)} title="Join Team" size="md">
        <form onSubmit={handleJoinSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Join Code</label>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="form-input"
              placeholder="Enter join code (e.g., ABC123)"
              maxLength={6}
              required
              autoFocus
            />
          </div>
          {joinError && <Alert variant="error">{joinError}</Alert>}
          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setShowJoinModal(false)} disabled={joinLoading}>Cancel</Button>
            <Button variant="primary" type="submit" disabled={joinLoading}>{joinLoading ? 'Joining...' : 'Join Team'}</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showAssignGuideModal} onClose={() => { setShowAssignGuideModal(false); setAssignGuideTeamId(null) }} title="Assign Guide" size="md">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {assignGuideError && <Alert variant="error">{assignGuideError}</Alert>}
          <div className="form-group">
            <label className="form-label">Select Faculty Guide *</label>
            {facultyUsers.length > 0 ? (
              <select
                value={selectedGuideId}
                onChange={(e) => setSelectedGuideId(e.target.value)}
                className="form-input"
              >
                <option value="">-- Select a guide --</option>
                {facultyUsers.map((faculty) => (
                  <option key={faculty._id} value={faculty._id}>
                    {faculty.name} ({faculty.email}){faculty.branch ? ` - ${faculty.branch}` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div>
                <Alert variant="info">
                  User list endpoint unavailable. Enter the faculty member's ID manually:
                </Alert>
                <input
                  type="text"
                  value={selectedGuideId}
                  onChange={(e) => setSelectedGuideId(e.target.value)}
                  className="form-input"
                  placeholder="Faculty user ID (MongoDB ObjectId)"
                />
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => { setShowAssignGuideModal(false); setAssignGuideTeamId(null) }} disabled={assignGuideLoading}>Cancel</Button>
            <Button variant="primary" onClick={handleAssignGuideSubmit} disabled={assignGuideLoading}>{assignGuideLoading ? 'Assigning...' : 'Assign Guide'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}