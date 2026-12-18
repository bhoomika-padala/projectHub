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

export default function Dashboard() {
  const { user } = useAuth()
  const [teams, setTeams] = useState([])
  const [milestones, setMilestones] = useState([])
  const [reviews, setReviews] = useState([])
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return

    const loadDashboard = async () => {
      setLoading(true)
      const requests = [
        api.get('/teams'),
        api.get('/milestones/templates'),
        api.get('/reviews'),
      ]

      if (user.role === 'coordinator') {
        requests.push(api.get('/users/all'))
      }

      const results = await Promise.allSettled(requests)

      setTeams(
        results[0].status === 'fulfilled' && Array.isArray(results[0].value.data)
          ? results[0].value.data
          : []
      )
      setMilestones(
        results[1].status === 'fulfilled' && Array.isArray(results[1].value.data)
          ? results[1].value.data
          : []
      )
      setReviews(
        results[2].status === 'fulfilled' && Array.isArray(results[2].value.data)
          ? results[2].value.data
          : []
      )
      if (user.role === 'coordinator' && results[3]) {
        setUsers(
          results[3].status === 'fulfilled' && Array.isArray(results[3].value.data)
            ? results[3].value.data
            : []
        )
      }
      setLoading(false)
    }

    loadDashboard()
  }, [user])

  const unassignedTeams = useMemo(
    () => teams.filter((t) => !t.guide && !t.guideId && !t.facultyGuide),
    [teams]
  )

  const overviewChartData = useMemo(() => {
    const base = [
      { name: 'Teams', count: teams.length },
      { name: 'Milestones', count: milestones.length },
      { name: 'Reviews', count: reviews.length },
    ]
    if (user?.role === 'coordinator') {
      base.unshift({ name: 'Users', count: users.length })
    }
    return base
  }, [teams.length, milestones.length, reviews.length, users.length, user?.role])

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

  const statCards = [
    {
      label: user.role === 'student' ? 'My Teams' : user.role === 'faculty' ? 'Assigned Teams' : 'Total Teams',
      value: teams.length,
      meta:
        user.role === 'coordinator'
          ? `${unassignedTeams.length} awaiting guide`
          : 'Active project teams',
      icon: FolderKanban,
      tint: '#eff6ff',
      color: '#2563eb',
    },
    {
      label: 'Milestones',
      value: milestones.length,
      meta: user.role === 'coordinator' ? 'Templates defined' : 'Project deliverables',
      icon: ClipboardList,
      tint: '#ecfdf5',
      color: '#059669',
    },
    {
      label: 'Reviews',
      value: reviews.length,
      meta: 'Logged review records',
      icon: MessageSquareCheck,
      tint: '#f5f3ff',
      color: '#7c3aed',
    },
    user.role === 'coordinator'
      ? {
          label: 'Total Users',
          value: users.length,
          meta: 'Students, faculty & admins',
          icon: Users,
          tint: '#fffbeb',
          color: '#d97706',
        }
      : {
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
                          {team.name || team.projectTitle || 'Untitled Team'}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>
                          {team.members?.length || 0} member(s)
                        </div>
                      </div>
                      <Badge variant={team.guide || team.guideId ? 'success' : 'warning'}>
                        {team.guide || team.guideId ? 'Guided' : 'Pending Guide'}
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
                          {team.name || team.projectTitle || 'Untitled Team'}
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
                      : 'All teams currently have a faculty guide assigned.'}
                  </span>
                </div>
              )
            ) : milestones.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {milestones.slice(0, 5).map((m) => (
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
                      {m.title || m.name || 'Milestone'}
                    </span>
                    <span style={{ fontSize: '0.82rem', color: 'var(--gray-500)' }}>
                      {m.dueDate ? `Due ${new Date(m.dueDate).toLocaleDateString()}` : 'No due date'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, color: 'var(--gray-500)', fontSize: '0.9rem' }}>
                No milestone templates have been created yet.
              </p>
            )}
          </Card>
        </>
      )}
    </div>
  )
}