import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  FolderKanban,
  ClipboardList,
  MessageSquareCheck,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  UserCheck,
  Clock,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { useAuth } from '../context/AuthContext.jsx'
import api from '../services/api.js'
import { Navbar, PageHeader, Card, Badge } from '../components'

const ROLE_COLORS = {
  student: '#2563eb',
  faculty: '#10b981',
  coordinator: '#7c3aed',
}

const STATUS_BADGE = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  not_started: 'gray',
  in_progress: 'primary',
  submitted: 'warning',
}

export default function Dashboard() {
  const { user } = useAuth()
  const [teams, setTeams] = useState([])
  const [teamMilestonesMap, setTeamMilestonesMap] = useState({})
  const [reviews, setReviews] = useState([])
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  // Coordinator filters
  const [statusFilter, setStatusFilter] = useState('all')
  const [guideFilter, setGuideFilter] = useState('all')
  const [milestoneFilter, setMilestoneFilter] = useState('all')

  useEffect(() => {
    if (!user) return

    const loadDashboard = async () => {
      setLoading(true)
      const requests = [
        api.get('/teams'),
        api.get('/reviews'),
      ]

      if (user.role === 'coordinator') {
        requests.push(api.get('/users/all'))
      }

      const results = await Promise.allSettled(requests)

      const loadedTeams =
        results[0].status === 'fulfilled' && Array.isArray(results[0].value.data)
          ? results[0].value.data
          : []
      setTeams(loadedTeams)

      setReviews(
        results[1].status === 'fulfilled' && Array.isArray(results[1].value.data)
          ? results[1].value.data
          : []
      )

      if (user.role === 'coordinator' && results[2]) {
        setUsers(
          results[2].status === 'fulfilled' && Array.isArray(results[2].value.data)
            ? results[2].value.data
            : []
        )
      }

      // Load actual milestones per team so dashboard shows real progress
      const milestoneEntries = await Promise.allSettled(
        loadedTeams.map((t) =>
          api.get(`/milestones/team/${t._id}`).then((res) => [t._id, res.data])
        )
      )
      const map = {}
      milestoneEntries.forEach((entry) => {
        if (entry.status === 'fulfilled') {
          const [teamId, data] = entry.value
          map[teamId] = Array.isArray(data) ? data : []
        }
      })
      setTeamMilestonesMap(map)
      setLoading(false)
    }

    loadDashboard()
  }, [user])

  const allMilestones = useMemo(
    () => Object.values(teamMilestonesMap).flat(),
    [teamMilestonesMap]
  )

  const pendingTeams = useMemo(
    () => teams.filter((t) => t.status === 'pending'),
    [teams]
  )

  const unassignedTeams = useMemo(
    () => teams.filter((t) => t.status === 'approved' && !t.guide),
    [teams]
  )

  const overdueMilestones = useMemo(() => {
    const now = new Date()
    return allMilestones.filter(
      (m) => m.dueDate && new Date(m.dueDate) < now && m.status !== 'approved'
    )
  }, [allMilestones])

  const facultyList = useMemo(
    () => users.filter((u) => u.role === 'faculty'),
    [users]
  )

  const trackingRows = useMemo(() => {
    return teams.map((team) => {
      const tMilestones = teamMilestonesMap[team._id] || []
      const sorted = [...tMilestones].sort((a, b) => a.order - b.order)
      const current =
        sorted.find((m) => ['submitted', 'in_progress', 'rejected'].includes(m.status)) ||
        sorted.find((m) => m.status === 'not_started') ||
        sorted[sorted.length - 1] ||
        null
      const approvedCount = sorted.filter((m) => m.status === 'approved').length
      const progressPct = sorted.length > 0 ? Math.round((approvedCount / sorted.length) * 100) : 0

      return {
        team,
        milestones: sorted,
        currentMilestone: current,
        currentStatus: current ? current.status : 'none',
        progressPct,
      }
    })
  }, [teams, teamMilestonesMap])

  const filteredRows = useMemo(() => {
    return trackingRows.filter(({ team, currentStatus }) => {
      if (statusFilter !== 'all' && team.status !== statusFilter) return false
      if (guideFilter === 'unassigned' && team.guide) return false
      if (guideFilter !== 'all' && guideFilter !== 'unassigned' && team.guide?._id !== guideFilter) {
        return false
      }
      if (milestoneFilter !== 'all' && currentStatus !== milestoneFilter) return false
      return true
    })
  }, [trackingRows, statusFilter, guideFilter, milestoneFilter])

  const overviewChartData = useMemo(() => {
    const base = [
      { name: 'Teams', count: teams.length },
      { name: 'Milestones', count: allMilestones.length },
      { name: 'Reviews', count: reviews.length },
    ]
    if (user?.role === 'coordinator') {
      base.unshift({ name: 'Users', count: users.length })
    }
    return base
  }, [teams.length, allMilestones.length, reviews.length, users.length, user?.role])

  const userRoleData = useMemo(() => {
    const counts = { student: 0, faculty: 0, coordinator: 0 }
    users.forEach((u) => {
      if (counts[u.role] !== undefined) counts[u.role] += 1
    })
    return Object.entries(counts)
      .filter(([, value]) => value > 0)
      .map(([role, value]) => ({
        name: role.charAt(0).toUpperCase() + role.slice(1),
        value,
        color: ROLE_COLORS[role],
      }))
  }, [users])

  if (!user) return null

  const statCards =
    user.role === 'coordinator'
      ? [
          {
            label: 'Total Teams',
            value: teams.length,
            meta: `${teams.filter((t) => t.status === 'approved').length} approved`,
            icon: FolderKanban,
            tint: '#eff6ff',
            color: '#2563eb',
          },
          {
            label: 'Pending Approval',
            value: pendingTeams.length,
            meta: 'Awaiting coordinator review',
            icon: AlertCircle,
            tint: '#fffbeb',
            color: '#d97706',
          },
          {
            label: 'Unassigned Guides',
            value: unassignedTeams.length,
            meta: 'Approved teams needing guide',
            icon: Users,
            tint: '#f5f3ff',
            color: '#7c3aed',
          },
          {
            label: 'Overdue Milestones',
            value: overdueMilestones.length,
            meta: `${allMilestones.length} total milestone(s)`,
            icon: Clock,
            tint: '#fef2f2',
            color: '#dc2626',
          },
        ]
      : [
          {
            label: user.role === 'student' ? 'My Teams' : 'Assigned Teams',
            value: teams.length,
            meta: 'Active project teams',
            icon: FolderKanban,
            tint: '#eff6ff',
            color: '#2563eb',
          },
          {
            label: 'Milestones',
            value: allMilestones.length,
            meta: `${overdueMilestones.length} overdue`,
            icon: ClipboardList,
            tint: '#ecfdf5',
            color: '#059669',
          },
          {
            label: 'Reviews',
            value: reviews.length,
            meta: 'Scheduled review sessions',
            icon: MessageSquareCheck,
            tint: '#f5f3ff',
            color: '#7c3aed',
          },
          {
            label: 'Account Role',
            value: user.role.charAt(0).toUpperCase() + user.role.slice(1),
            meta: user.rollNumber ? `ID: ${user.rollNumber}` : user.email,
            icon: UserCheck,
            tint: '#fffbeb',
            color: '#d97706',
          },
        ]

  return (
    <div className="app">
      <Navbar />
      <PageHeader
        title="Dashboard"
        subtitle={`Welcome back, ${user.name}${user.rollNumber ? ` (${user.rollNumber})` : ''}`}
      />

      {loading ? (
        <div className="loading">
          <div className="spinner" />
          <p>Loading dashboard overview...</p>
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="stats-grid">
            {statCards.map((stat) => {
              const Icon = stat.icon
              return (
                <div className="stat-card" key={stat.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="stat-label">{stat.label}</span>
                    <span
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 9,
                        background: stat.tint,
                        color: stat.color,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={18} />
                    </span>
                  </div>
                  <div className="stat-value">{stat.value}</div>
                  <div className="stat-meta">{stat.meta}</div>
                </div>
              )
            })}
          </div>

          {/* Coordinator Project Tracking Table */}
          {user.role === 'coordinator' && (
            <Card style={{ marginBottom: '1.25rem' }}>
              <div className="card-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                <h2 className="card-title">Project Tracking</h2>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <select
                    className="form-select"
                    style={{ width: 'auto', minWidth: 140 }}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>

                  <select
                    className="form-select"
                    style={{ width: 'auto', minWidth: 150 }}
                    value={guideFilter}
                    onChange={(e) => setGuideFilter(e.target.value)}
                  >
                    <option value="all">All Guides</option>
                    <option value="unassigned">Unassigned</option>
                    {facultyList.map((f) => (
                      <option key={f._id} value={f._id}>{f.name}</option>
                    ))}
                  </select>

                  <select
                    className="form-select"
                    style={{ width: 'auto', minWidth: 160 }}
                    value={milestoneFilter}
                    onChange={(e) => setMilestoneFilter(e.target.value)}
                  >
                    <option value="all">All Milestones</option>
                    <option value="none">No Milestones</option>
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="submitted">Submitted</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
              </div>

              {filteredRows.length === 0 ? (
                <div className="empty-state" style={{ padding: '2rem 1rem', textAlign: 'center' }}>
                  <p>No teams match the selected filters.</p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--gray-200)', color: 'var(--gray-600)' }}>
                        <th style={{ padding: '0.65rem 0.5rem' }}>Team / Project</th>
                        <th style={{ padding: '0.65rem 0.5rem' }}>Approval</th>
                        <th style={{ padding: '0.65rem 0.5rem' }}>Guide</th>
                        <th style={{ padding: '0.65rem 0.5rem' }}>Current Milestone</th>
                        <th style={{ padding: '0.65rem 0.5rem' }}>Milestone Status</th>
                        <th style={{ padding: '0.65rem 0.5rem' }}>Progress</th>
                        <th style={{ padding: '0.65rem 0.5rem' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRows.map(({ team, currentMilestone, currentStatus, progressPct }) => (
                        <tr key={team._id} style={{ borderBottom: '1px solid var(--gray-100)' }}>
                          <td style={{ padding: '0.7rem 0.5rem' }}>
                            <div style={{ fontWeight: 600 }}>{team.name}</div>
                            {team.title && (
                              <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>{team.title}</div>
                            )}
                          </td>
                          <td style={{ padding: '0.7rem 0.5rem' }}>
                            <Badge variant={STATUS_BADGE[team.status] || 'gray'}>
                              {team.status}
                            </Badge>
                          </td>
                          <td style={{ padding: '0.7rem 0.5rem' }}>
                            {team.guide ? team.guide.name : <span style={{ color: '#b45309' }}>Unassigned</span>}
                          </td>
                          <td style={{ padding: '0.7rem 0.5rem' }}>
                            {currentMilestone ? `M${currentMilestone.order} · ${currentMilestone.title}` : '—'}
                          </td>
                          <td style={{ padding: '0.7rem 0.5rem' }}>
                            {currentMilestone ? (
                              <Badge variant={STATUS_BADGE[currentStatus] || 'gray'}>
                                {currentStatus.replace('_', ' ')}
                              </Badge>
                            ) : (
                              <span style={{ color: 'var(--gray-400)' }}>None</span>
                            )}
                          </td>
                          <td style={{ padding: '0.7rem 0.5rem' }}>
                            {progressPct}%
                          </td>
                          <td style={{ padding: '0.7rem 0.5rem', textAlign: 'right' }}>
                            <Link to="/teams" className="btn btn-outline btn-sm">
                              Open
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {/* Charts Row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '1.25rem',
              marginBottom: '1.25rem',
            }}
          >
            <Card>
              <div className="card-header">
                <h2 className="card-title">Project Activity Overview</h2>
              </div>
              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overviewChartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: 8,
                        fontSize: '0.85rem',
                      }}
                    />
                    <Bar dataKey="count" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={52} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <div className="card-header">
                <h2 className="card-title">
                  {user.role === 'coordinator' ? 'Users by Role' : 'Recent Teams'}
                </h2>
              </div>

              {user.role === 'coordinator' ? (
                userRoleData.length > 0 ? (
                  <div style={{ width: '100%', height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={userRoleData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={88}
                          paddingAngle={3}
                        >
                          {userRoleData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            borderRadius: 8,
                            fontSize: '0.85rem',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '0.85rem' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                    <p>No user distribution data yet.</p>
                  </div>
                )
              ) : teams.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {teams.slice(0, 5).map((team) => (
                    <div
                      key={team._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.7rem 0.85rem',
                        borderRadius: 8,
                        background: 'var(--surface-subtle)',
                        border: '1px solid var(--gray-200)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                          {team.name || team.title || 'Untitled Team'}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>
                          {team.members?.length || 0} member(s)
                        </div>
                      </div>
                      <Badge variant={team.guide ? 'success' : 'warning'}>
                        {team.guide ? 'Guided' : 'Pending Guide'}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                  <p>No teams found yet.</p>
                </div>
              )}
            </Card>
          </div>

          {/* Action / Status Panel */}
          <Card>
            <div className="card-header">
              <h2 className="card-title">
                {user.role === 'coordinator' ? 'Needs Attention' : 'Upcoming Milestones'}
              </h2>
              <Link
                to={user.role === 'coordinator' ? '/teams' : '/milestones'}
                className="btn btn-outline btn-sm"
              >
                View All <ArrowRight size={14} />
              </Link>
            </div>

            {user.role === 'coordinator' ? (
              unassignedTeams.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {unassignedTeams.slice(0, 5).map((team) => (
                    <div
                      key={team._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '1rem',
                        padding: '0.75rem 1rem',
                        borderRadius: 8,
                        background: '#fffbeb',
                        border: '1px solid #fde68a',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <AlertCircle size={18} color="#b45309" />
                        <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                          {team.name || team.title || 'Untitled Team'}
                        </span>
                        <span style={{ fontSize: '0.82rem', color: '#92400e' }}>
                          No faculty guide assigned
                        </span>
                      </div>
                      <Link to="/teams" className="btn btn-primary btn-sm">
                        Assign Guide
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#047857', fontWeight: 500 }}>
                  <CheckCircle2 size={18} />
                  <span>
                    {teams.length === 0
                      ? 'No teams created yet.'
                      : 'All approved teams currently have a faculty guide assigned.'}
                  </span>
                </div>
              )
            ) : allMilestones.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {allMilestones.slice(0, 5).map((m) => (
                  <div
                    key={m._id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.75rem 1rem',
                      borderRadius: 8,
                      background: 'var(--surface-subtle)',
                      border: '1px solid var(--gray-200)',
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                      M{m.order} · {m.title}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <Badge variant={STATUS_BADGE[m.status] || 'gray'}>
                        {m.status.replace('_', ' ')}
                      </Badge>
                      <span style={{ fontSize: '0.82rem', color: 'var(--gray-500)' }}>
                        {m.dueDate ? `Due ${new Date(m.dueDate).toLocaleDateString()}` : 'No due date'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--gray-500)', fontSize: '0.9rem' }}>
                No milestones have been assigned yet.
              </p>
            )}
          </Card>
        </>
      )}
    </div>
  )
}