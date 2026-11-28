
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  X,
  Code,
  RefreshCw,
  Radio,
} from 'lucide-react'
import { api } from '../../lib/api'

function formatDate(value) {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function MetricCard({ title, children, description }) {
  return (
    <div className="p-5 rounded-2xl bg-white border border-[#E9E2D0] dark:bg-gray-900 dark:border-gray-800 space-y-2">
      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
        {title}
      </span>

      {children}

      <p className="text-[11px] text-gray-400">
        {description}
      </p>
    </div>
  )
}

function StatusPill({ failed }) {
  return (
    <span
      className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold border ${
        failed
          ? 'bg-red-50 text-red-700 border-red-200'
          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
      }`}
    >
      {failed ? 'FAILED' : 'PROCESSED'}
    </span>
  )
}

export default function Health() {
  const queryClient = useQueryClient()

  const [selectedPayload, setSelectedPayload] = useState(null)
  const [replayingId, setReplayingId] = useState(null)
  const [notice, setNotice] = useState(null)

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['admin-webhook-health'],

    queryFn: async () => {
      return api.get('/api/admin/health/webhooks')
    },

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

      queryClient.invalidateQueries({
        queryKey: ['admin-webhook-health'],
      })

      queryClient.invalidateQueries({
        queryKey: ['admin-payments-list'],
      })
    },

    onError: (error) => {
      setNotice({
        type: 'error',
        message: error.message || 'Unexpected failure during replay.',
      })
    },

    onSettled: () => {
      setReplayingId(null)
    },
  })

  const gateway = data?.gateway
  const events = data?.events || []

  const healthStatus = gateway?.status || 'healthy'

  const healthStyles = {
    healthy: 'text-emerald-600',
    warning: 'text-amber-600',
    critical: 'text-red-600',
  }

  return (
    <div className="space-y-6">

      {/* Original page heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#233D32]">
            System Health & Webhook Telemetry
          </h1>

          <p className="text-sm text-gray-500 mt-1">
            Monitor real-time payment gateway webhooks, SLA delivery intervals,
            failure logs, and manual event replay tools.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="rounded-xl px-4 py-2 text-xs flex items-center justify-center gap-2 border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`}
          />
          Refresh Telemetry
        </button>
      </div>

      {/* Notifications */}
      {notice && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{notice.message}</span>

          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          <p className="font-semibold">
            Unable to load webhook telemetry.
          </p>

          <p className="text-xs mt-1">
            {error?.message}
          </p>

          <button
            type="button"
            onClick={() => refetch()}
            className="text-xs font-semibold underline mt-2"
          >
            Try again
          </button>
        </div>
      )}

      {/* Four original gateway metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        <MetricCard
          title="Gateway Mode"
          description={
            gateway?.mode === 'TEST'
              ? 'Active with test keys (no real funds charged)'
              : 'Live production keys active'
          }
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-2xl font-bold text-gray-900 dark:text-white">
              {gateway?.mode || 'TEST'}
            </span>

            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
              {gateway?.provider || 'Razorpay'}
            </span>
          </div>
        </MetricCard>

        <MetricCard
          title="Webhook Health Status"
          description="SLA target: 99.9% delivery within 500ms"
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-2xl font-bold capitalize ${
                healthStyles[healthStatus] || 'text-gray-900'
              }`}
            >
              {healthStatus}
            </span>

            {healthStatus === 'healthy' ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-amber-500" />
            )}
          </div>
        </MetricCard>

        <MetricCard
          title="Failed Events (24h)"
          description="Events rejected or timed out"
        >
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {gateway?.failedEvents24h ?? 0}
          </div>
        </MetricCard>

        <MetricCard
          title="Stuck Pending (>30m)"
          description="Orders pending without capture"
        >
          <div className="text-2xl font-bold text-gray-900 dark:text-white">
            {gateway?.stuckPendingPayments ?? 0}
          </div>
        </MetricCard>
      </div>

      {/* Original incoming webhook event log */}
      <div className="bg-white dark:bg-gray-900 border border-[#E9E2D0] dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm">

        <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-bold text-base text-gray-900 dark:text-white">
            Incoming Webhook Event Log
          </h2>

          <span className="text-xs text-gray-400">
            Last Event: {formatDate(gateway?.lastReceivedAt)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[850px]">

            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/70 text-gray-500 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Event Type</th>
                <th className="py-3 px-4">Event ID</th>
                <th className="py-3 px-4">Received At</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Failure Reason</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">

              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    Loading webhook events...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No webhook events recorded yet. Perform a checkout test to trigger events.
                  </td>
                </tr>
              ) : (
                events.map((event) => (
                  <tr
                    key={event.id}
                    className="hover:bg-gray-50/60 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-bold text-gray-900 font-mono">
                      {event.type}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-400">
                      {event.eventId}
                    </td>

                    <td className="py-3.5 px-4 text-gray-600">
                      {formatDate(event.createdAt)}
                    </td>

                    <td className="py-3.5 px-4">
                      <StatusPill failed={Boolean(event.error)} />
                    </td>

                    <td className="py-3.5 px-4 text-rose-600 text-[11px]">
                      {event.error || '—'}
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedPayload(event.payload)}
                        className="text-[11px] font-semibold text-[#47664A] hover:underline"
                      >
                        Payload
                      </button>

                      <button
                        type="button"
                        disabled={replayingId === event.id || replayMutation.isPending}
                        onClick={() => {
                          const confirmed = window.confirm(
                            'Replay this webhook event? It will be processed again.'
                          )

                          if (confirmed) {
                            replayMutation.mutate(event.id)
                          }
                        }}
                        className="text-[11px] font-semibold text-amber-600 hover:underline disabled:opacity-50"
                      >
                        {replayingId === event.id ? 'Replaying...' : 'Replay'}
                      </button>
                    </td>
                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-gray-100 text-[11px] text-gray-400 flex items-center gap-2">
          <Radio className="w-3.5 h-3.5" />
          Automatically refreshes every 15 seconds. Showing up to 40 recent Razorpay events.
        </div>
      </div>

      {/* Original JSON payload inspector */}
      {selectedPayload !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setSelectedPayload(null)}
        >
          <div
            className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Code className="w-5 h-5 text-[#47664A]" />

                <h3 className="font-bold text-base text-gray-900 dark:text-white">
                  Raw Webhook Event Payload
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPayload(null)}
                aria-label="Close payload"
                className="p-1 rounded-xl text-gray-400 hover:text-gray-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <pre className="max-h-96 overflow-auto p-4 rounded-xl bg-gray-900 text-gray-100 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words">
              {JSON.stringify(selectedPayload, null, 2)}
            </pre>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedPayload(null)}
                className="rounded-xl px-4 py-2 text-xs border border-gray-300 hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
