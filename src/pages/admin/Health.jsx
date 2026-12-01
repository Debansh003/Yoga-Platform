import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Code,
  Copy,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { api } from '../../lib/api'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  ConfirmDialog,
  FilterTabs,
  LoadState,
  Metric,
  Notice,
  Page,
  Panel,
  StatusBadge,
} from './components/AdminUI'
import { formatAdminDate } from './components/adminUtils'

export default function Health() {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [eventFilter, setEventFilter] = useState('ALL')
  const [selectedPayload, setSelectedPayload] = useState(null)
  const [copiedPayload, setCopiedPayload] = useState(false)
  const [replayTarget, setReplayTarget] = useState(null)
  const [replayingId, setReplayingId] = useState(null)
  const [notice, setNotice] = useState(null)

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin-webhook-health'],
    queryFn: () => api.get('/api/admin/health/webhooks'),
    refetchInterval: 15000,
  })

  const replayMutation = useMutation({
    mutationFn: async (webhookId) => {
      setReplayingId(webhookId)
      return api.post(`/api/admin/health/webhooks/${webhookId}/replay`)
    },
    onSuccess: () => {
      setNotice({
        type: 'success',
        message: 'Webhook event reprocessed successfully.',
      })
      toast.success('Webhook replayed', 'Updated event processing status.')
      queryClient.invalidateQueries({ queryKey: ['admin-webhook-health'] })
      queryClient.invalidateQueries({ queryKey: ['admin-payments-list'] })
    },
    onError: (err) => {
      setNotice({
        type: 'error',
        message: err.message || 'Unexpected failure during replay.',
      })
    },
    onSettled: () => {
      setReplayingId(null)
      setReplayTarget(null)
    },
  })

  const gateway = data?.gateway
  const events = data?.events || []
  const healthStatus = gateway?.status || 'healthy'
  const failedEvents = events.filter((e) => Boolean(e.error))
  const filteredEvents = events.filter((event) => {
    if (eventFilter === 'FAILED') return Boolean(event.error)
    if (eventFilter === 'PROCESSED') return !event.error
    return true
  })

  async function copyPayload() {
    if (selectedPayload === null) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(selectedPayload, null, 2))
      setCopiedPayload(true)
      window.setTimeout(() => setCopiedPayload(false), 1800)
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <Page
      eyebrow="SYSTEM TELEMETRY"
      title="System Health & Webhooks"
      description="Monitor Razorpay gateway health, failure logs, stuck pending orders, and replay events safely."
      icon={Activity}
      actions={
        <Button variant="secondary" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
          Refresh Telemetry
        </Button>
      }
    >
      {notice && (
        <Notice type={notice.type} onClose={() => setNotice(null)}>
          {notice.message}
        </Notice>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Metric
          label="Gateway Mode"
          value={gateway?.mode || 'TEST'}
          trend={gateway?.provider || 'Razorpay'}
          detail={
            gateway?.mode === 'TEST'
              ? 'Active with test keys'
              : 'Live production keys active'
          }
          icon={ShieldCheck}
          tone={gateway?.mode === 'TEST' ? 'amber' : 'sage'}
        />
        <Metric
          label="Webhook Health"
          value={String(healthStatus).toUpperCase()}
          detail={`Last event: ${formatAdminDate(gateway?.lastReceivedAt, true)}`}
          icon={healthStatus === 'healthy' ? CheckCircle2 : AlertTriangle}
          tone={healthStatus === 'healthy' ? 'teal' : 'amber'}
        />
        <Metric
          label="Failed Events (24h)"
          value={gateway?.failedEvents24h ?? 0}
          detail="Events with processing errors"
          icon={AlertTriangle}
          tone={(gateway?.failedEvents24h ?? 0) > 0 ? 'rose' : 'sage'}
        />
        <Metric
          label="Stuck Pending (>30m)"
          value={gateway?.stuckPendingPayments ?? 0}
          detail="Orders awaiting settlement"
          icon={Clock}
          tone={(gateway?.stuckPendingPayments ?? 0) > 0 ? 'amber' : 'teal'}
        />
      </div>

      <Panel
        title="Incoming webhook log"
        description="Auto-refreshes every 15 seconds (latest 40 Razorpay events)."
        icon={Radio}
        actions={
          <FilterTabs
            value={eventFilter}
            onChange={setEventFilter}
            options={[
              { value: 'ALL', label: 'All', count: events.length },
              { value: 'PROCESSED', label: 'Processed', count: events.length - failedEvents.length },
              { value: 'FAILED', label: 'Failed', count: failedEvents.length },
            ]}
          />
        }
      >
        <LoadState
          loading={isLoading}
          error={isError ? error?.message : ''}
          empty={!isLoading && !isError && filteredEvents.length === 0}
          emptyText="No webhook events match this view."
          onRetry={() => refetch()}
        />

        {!isLoading && !isError && filteredEvents.length > 0 && (
          <div className="overflow-x-auto -mx-5 sm:-mx-6">
            <table className="w-full text-left text-xs min-w-[860px]">
              <thead>
                <tr className="border-b border-border-hairline text-[11px] uppercase tracking-wider text-text-subtle">
                  <th className="py-3 px-6 font-semibold">Event Type</th>
                  <th className="py-3 px-4 font-semibold">Event ID</th>
                  <th className="py-3 px-4 font-semibold">Received At</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Failure Reason</th>
                  <th className="py-3 px-6 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-elevated/50 transition-colors">
                    <td className="py-3.5 px-6 font-mono font-bold text-text">{event.type}</td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-muted">{event.eventId}</td>
                    <td className="py-3.5 px-4 text-muted">
                      {formatAdminDate(event.createdAt, true)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge
                        status={event.error ? 'FAILED' : 'PROCESSED'}
                        label={event.error ? 'FAILED' : 'PROCESSED'}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-rose text-[11px] max-w-xs truncate">
                      {event.error || '—'}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setCopiedPayload(false)
                            setSelectedPayload(event.payload)
                          }}
                        >
                          <Code size={13} /> Payload
                        </Button>
                        <Button
                          type="button"
                          variant="tint"
                          size="sm"
                          disabled={replayingId === event.id || replayMutation.isPending}
                          onClick={() => setReplayTarget(event)}
                        >
                          <RotateCcw size={13} />
                          {replayingId === event.id ? 'Replaying…' : 'Replay'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ConfirmDialog
        isOpen={Boolean(replayTarget)}
        onClose={() => setReplayTarget(null)}
        onConfirm={() => replayTarget && replayMutation.mutate(replayTarget.id)}
        title="Replay webhook event?"
        description={`Re-process stored ${replayTarget?.type} (${replayTarget?.eventId}) against your live Razorpay webhook handler.`}
        confirmLabel="Replay Event"
        variant="primary"
        loading={replayMutation.isPending}
      />

      <Modal
        isOpen={selectedPayload !== null}
        onClose={() => setSelectedPayload(null)}
        title="Raw Webhook Event Payload"
      >
        {selectedPayload !== null && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button type="button" variant="secondary" size="sm" onClick={copyPayload}>
                {copiedPayload ? <Check size={14} /> : <Copy size={14} />}
                {copiedPayload ? 'Copied JSON' : 'Copy JSON'}
              </Button>
            </div>
            <pre className="max-h-96 overflow-auto p-4 rounded-2xl bg-[#0E1512] text-[#E8EFE9] font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words">
              {JSON.stringify(selectedPayload, null, 2)}
            </pre>
          </div>
        )}
      </Modal>
    </Page>
  )
}
