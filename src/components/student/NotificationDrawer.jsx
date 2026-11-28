
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  X,
  Check,
  Bell,
  Calendar,
  Award,
  CreditCard,
} from 'lucide-react'
import { api } from '../../lib/api'

export default function NotificationDrawer({ isOpen, onClose }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [filter, setFilter] = useState('all')

  // Fetch notifications when the drawer is opened.
  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      return api.get('/api/notifications')
    },
    enabled: isOpen,
    refetchInterval: 60000,
  })

  // Mark one notification as read.
  const markAsReadMutation = useMutation({
    mutationFn: async (id) => {
      await api.patch(`/api/notifications/${id}/read`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['notifications'],
      })
    },
  })

  // Mark all notifications as read.
  const markAllMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/notifications/read-all')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['notifications'],
      })
    },
  })

  if (!isOpen) return null

  const notifications = data?.notifications || []

  const filtered =
    filter === 'unread'
      ? notifications.filter((notification) => !notification.readAt)
      : notifications

  function getIcon(type) {
    switch (type) {
      case 'BOOKING_CONFIRMED':
      case 'CLASS_REMINDER':
        return <Calendar className="w-4 h-4 text-emerald-600" />

      case 'CERTIFICATE_ISSUED':
      case 'BADGE_EARNED':
        return <Award className="w-4 h-4 text-amber-500" />

      case 'PAYMENT_SUCCEEDED':
      case 'PAYMENT_FAILED':
        return <CreditCard className="w-4 h-4 text-blue-500" />

      default:
        return <Bell className="w-4 h-4 text-gray-500" />
    }
  }

  function handleNotificationClick(item) {
    if (!item.readAt) {
      markAsReadMutation.mutate(item.id)
    }

    if (item.actionUrl) {
      navigate(item.actionUrl)
      onClose()
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notification Center"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] shadow-2xl flex flex-col animate-in slide-in-from-right font-figtree select-none"
        onClick={(event) => event.stopPropagation()}
      >

        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-[var(--primary-sage)]" />

            <h2 className="font-outfit font-bold text-lg text-[var(--text-primary)]">
              Notifications
            </h2>

            {(data?.unreadCount || 0) > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--primary-sage)] text-[var(--on-primary)] shadow-2xs">
                {data.unreadCount}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between text-xs">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-[var(--primary-sage)] text-[var(--on-primary)] font-bold shadow-2xs'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              All
            </button>

            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                filter === 'unread'
                  ? 'bg-[var(--primary-sage)] text-[var(--on-primary)] font-bold shadow-2xs'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              Unread
            </button>
          </div>

          {(data?.unreadCount || 0) > 0 && (
            <button
              type="button"
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
              className="text-[var(--primary-sage)] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {markAllMutation.isPending
                  ? 'Marking...'
                  : 'Mark all as read'}
              </span>
            </button>
          )}
        </div>

        {/* Notification Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">

          {isLoading && (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              Loading notifications...
            </div>
          )}

          {!isLoading && filtered.length === 0 && (
            <div className="py-16 text-center space-y-2">
              <Bell className="w-10 h-10 text-[var(--text-subtle)] mx-auto" />

              <p className="text-sm font-semibold text-[var(--text-primary)] font-outfit">
                {filter === 'unread'
                  ? 'No unread notifications'
                  : 'You have no notifications'}
              </p>

              <p className="text-xs text-[var(--text-muted)]">
                Updates regarding your bookings and sessions will appear here.
              </p>
            </div>
          )}

          {!isLoading &&
            filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex gap-3 ${
                  !item.readAt
                    ? 'bg-[var(--sage-tint)]/60 border-[var(--primary-sage)]/30'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] opacity-90'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-[var(--sage-tint)] text-[var(--sage-tint-icon)] flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(item.type)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-bold text-[var(--text-primary)] font-outfit truncate">
                      {item.title}
                    </p>

                    <span className="text-[10px] text-[var(--text-subtle)] shrink-0">
                      {new Date(item.createdAt).toLocaleDateString(
                        undefined,
                        {
                          month: 'short',
                          day: 'numeric',
                        }
                      )}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">
                    {item.body}
                  </p>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  )
}
