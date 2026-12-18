import { useState, useEffect } from 'react'
import api from '../services/api.js'

const typeIcons = {
  team_invite: '📨',
  milestone_submission: '📋',
  grade_available: '📊',
  review_scheduled: '📅',
  approval_update: '✅',
  general: '🔔',
  marks_posted: '📈',
  final_marks: '🎓',
  review_created: '📝',
}

const typeColors = {
  team_invite: 'var(--primary-color, #007bff)',
  milestone_submission: 'var(--success-color, #28a745)',
  grade_available: 'var(--warning-color, #ffc107)',
  review_scheduled: 'var(--purple-color, #6f42c1)',
  approval_update: 'var(--success-color, #28a745)',
  general: 'var(--gray-600)',
  marks_posted: 'var(--info-color, #17a2b8)',
  final_marks: 'var(--purple-color, #6f42c1)',
  review_created: 'var(--primary-color, #007bff)',
}

export default function NotificationList({ limit = 20, showMarkAll = true, onNotificationClick }) {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [unreadCount, setUnreadCount] = useState(0)

  const fetchNotifications = async () => {
    try {
      const [notifsRes, countRes] = await Promise.all([
        api.get('/notifications', { params: { limit, unreadOnly: false } }),
        api.get('/notifications/unread-count'),
      ])
      setNotifications(notifsRes.data)
      setUnreadCount(countRes.data.count || 0)
    } catch (err) {
      console.error('Failed to fetch notifications:', err)
    } finally {
      setLoading(false)
    }
  }

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`)
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n))
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch (err) {
      console.error('Failed to mark as read:', err)
    }
  }

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all')
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      setUnreadCount(0)
    } catch (err) {
      console.error('Failed to mark all as read:', err)
    }
  }

  const deleteNotification = async (id) => {
    try {
      await api.delete(`/notifications/${id}`)
      setNotifications(prev => prev.filter(n => n._id !== id))
    } catch (err) {
      console.error('Failed to delete notification:', err)
    }
  }

  useEffect(() => {
    fetchNotifications()
  }, [limit])

  if (loading) {
    return (
      <div className="loading" style={{ padding: '2rem', textAlign: 'center' }}>
        <div className="spinner"></div>
        <p style={{ marginTop: '0.5rem', color: 'var(--gray-600)' }}>Loading notifications...</p>
      </div>
    )
  }

  if (notifications.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '2rem', textAlign: 'center' }}>
        <div className="empty-state-icon" style={{ fontSize: '3rem' }}>🔔</div>
        <p>No notifications yet</p>
      </div>
    )
  }

  return (
    <div className="notification-list">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3 style={{ margin: 0 }}>Notifications {unreadCount > 0 && <span className="badge badge-primary">{unreadCount}</span>}</h3>
        {showMarkAll && unreadCount > 0 && (
          <button onClick={markAllAsRead} className="btn btn-outline btn-sm">Mark all as read</button>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {notifications.map(notification => (
          <div
            key={notification._id}
            className={`notification-item ${!notification.read ? 'unread' : ''}`}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem',
              padding: '1rem',
              background: notification.read ? 'var(--white)' : 'var(--primary-bg, #e7f1ff)',
              border: '1px solid var(--gray-200)',
              borderRadius: 'var(--radius)',
              cursor: onNotificationClick ? 'pointer' : 'default',
              transition: 'background var(--transition)',
            }}
            onClick={() => {
              if (!notification.read) markAsRead(notification._id)
              if (onNotificationClick) onNotificationClick(notification)
            }}
          >
            <span style={{ fontSize: '1.25rem', color: typeColors[notification.type] || 'var(--gray-600)' }}>
              {typeIcons[notification.type] || '🔔'}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: '0 0 0.25rem', fontWeight: notification.read ? '400' : '600' }}>
                {notification.message}
              </p>
              <small style={{ color: 'var(--gray-500)' }}>
                {new Date(notification.createdAt).toLocaleString()}
              </small>
            </div>
            {!notification.read && (
              <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>New</span>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation()
                deleteNotification(notification._id)
              }}
              className="btn btn-outline btn-sm"
              style={{ padding: '0.25rem', lineHeight: 1 }}
              aria-label="Delete notification"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}