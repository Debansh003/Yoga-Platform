import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Bell, Check, CheckCheck, Sparkles } from 'lucide-react'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  DataState,
  FilterTabs,
  Notice,
  Page,
  Panel,
  StatusBadge,
} from './components/InstructorUI'
import {
  formatDateTime,
  useApiAction,
  useApiData,
} from './components/instructorUtils'

export default function InstructorNotifications() {
  const outletContext = useOutletContext() || {}
  const toast = useToast()
  const { data, loading, error, reload } = useApiData('/api/instructor/notifications', {})
  const rows = Array.isArray(data) ? data : data?.notifications || []
  const action = useApiAction()
  const [filter, setFilter] = useState('ALL')

  const unreadCount = rows.filter((item) => !item.read).length
  const filteredRows = filter === 'UNREAD' ? rows.filter((item) => !item.read) : rows

  async function markRead(id) {
    const result = await action.run(
      `/api/instructor/notifications/${id}/read`,
      { method: 'PATCH' },
      'Marked notification as read.',
    )
    if (result) {
      await reload()
      outletContext.refreshUnreadNotifications?.()
    }
  }

  async function markAll() {
    const result = await action.run(
      '/api/instructor/notifications/read-all',
      { method: 'PATCH' },
      'All notifications marked as read.',
    )
    if (result) {
      toast.success('All caught up', 'Marked all instructor notifications as read.')
      await reload()
      outletContext.refreshUnreadNotifications?.()
    }
  }

  return (
    <Page
      eyebrow="STUDIO INBOX"
      title="Notifications"
      description="Stay informed on approvals, class bookings, cancellations, and studio announcements."
      icon={Bell}
      actions={
        unreadCount > 0 ? (
          <Button onClick={markAll} loading={action.loading}>
            <CheckCheck size={16} /> Mark All Read ({unreadCount})
          </Button>
        ) : null
      }
    >
      <Notice>{action.error}</Notice>

      <Panel
        title="Activity feed"
        description="Recent studio notifications linked to your instructor account."
        icon={Sparkles}
        actions={
          <FilterTabs
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'ALL', label: 'All', count: rows.length },
              { value: 'UNREAD', label: 'Unread', count: unreadCount },
            ]}
          />
        }
      >
        <DataState
          loading={loading}
          error={error}
          empty={!filteredRows.length}
          emptyTitle={filter === 'UNREAD' ? 'No unread notifications' : 'No notifications yet'}
          emptyDescription="Studio updates and class alerts will appear here."
          onRetry={reload}
        />

        {!loading && !error && filteredRows.length > 0 && (
          <div className="space-y-2.5">
            {filteredRows.map((notification, index) => {
              const isUnread = !notification.read
              return (
                <article
                  key={notification.id ?? index}
                  className={`rounded-2xl border p-4 transition-colors ${
                    isUnread
                      ? 'border-primary/35 bg-primary-tint/25'
                      : 'border-border-hairline bg-canvas/45'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span
                        className={`mt-0.5 w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isUnread ? 'bg-primary text-on-primary' : 'bg-elevated text-muted'
                        }`}
                      >
                        <Bell size={16} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-sm text-text">
                            {notification.title || notification.type || 'Notification'}
                          </h3>
                          {isUnread && <StatusBadge status="LIVE" label="Unread" />}
                        </div>
                        <p className="mt-1 text-sm text-muted leading-relaxed">
                          {notification.message || notification.body || ''}
                        </p>
                        <p className="mt-1.5 text-[11px] text-text-subtle">
                          {formatDateTime(notification.createdAt)}
                        </p>
                      </div>
                    </div>

                    {isUnread && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => markRead(notification.id)}
                        disabled={action.loading}
                      >
                        <Check size={13} /> Mark read
                      </Button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </Panel>
    </Page>
  )
}
