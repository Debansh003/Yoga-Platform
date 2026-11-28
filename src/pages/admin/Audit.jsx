
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, Eye, X, RefreshCw, AlertCircle } from 'lucide-react'
import { api } from '../../lib/api'

function formatUTC(value) {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Invalid date'

  return date.toISOString().replace('T', ' ').slice(0, 19)
}

function MetadataViewer({ value, onClose }) {
  if (!value) return null

  let formatted

  try {
    formatted = JSON.stringify(value, null, 2)
  } catch {
    formatted = String(value)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl shadow-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div>
            <h2 className="font-serif text-lg font-bold text-[#233D32]">
              Metadata Payload
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Audit record details
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close metadata viewer"
            className="p-2 rounded-lg hover:bg-gray-100"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <pre className="p-5 overflow-auto text-xs leading-relaxed font-mono text-gray-700 bg-gray-50 whitespace-pre-wrap break-words">
          {formatted}
        </pre>
      </div>
    </div>
  )
}

export default function Audit() {
  const [selectedMetadata, setSelectedMetadata] = useState(null)

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async () => {
      return api.get('/api/admin/audit')
    },
    refetchInterval: 30000,
  })

  const auditLogs = data?.auditLogs || []

  return (
    <div className="space-y-6">

      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E9E2D0]/60">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#233D32]">
            Platform Audit Trail & Security Ledger
          </h1>

          <p className="text-xs sm:text-sm text-[#292D2A]/70 font-light pt-1">
            Tamper-evident record of role assignments, privilege escalations, and administrative mutations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#E9E2D0] bg-white text-xs font-semibold text-[#233D32] hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="p-6 bg-white rounded-2xl border border-gray-200 text-sm text-gray-500">
          Loading audit records...
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="p-5 bg-red-50 border border-red-200 rounded-2xl">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
            <AlertCircle className="w-4 h-4" />
            Unable to load audit records
          </div>

          <p className="text-xs text-red-600 mt-2">
            {error?.message}
          </p>

          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 text-xs font-semibold text-red-700 underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Audit table */}
      {!isLoading && !isError && (
        <div className="bg-white rounded-3xl border border-[#E9E2D0] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[850px]">

              <thead className="bg-[#F8F7F2] border-b border-[#E9E2D0] text-[11px] font-semibold text-[#292D2A]/60 uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Timestamp (UTC)</th>
                  <th className="py-3.5 px-6">Action</th>
                  <th className="py-3.5 px-6">Target Entity</th>
                  <th className="py-3.5 px-6">Initiating Actor</th>
                  <th className="py-3.5 px-6">Metadata Payload</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E9E2D0]/60">

                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-xs text-[#292D2A]/60 italic">
                      <Activity className="w-6 h-6 mx-auto mb-2 text-[#6B8F71] opacity-50" />
                      No audit records recorded yet. Any administrative change will appear here automatically.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="hover:bg-[#F4F7F4]/30 transition-colors font-mono text-xs"
                    >
                      <td className="py-4 px-6 text-[#292D2A]/70 whitespace-nowrap">
                        {formatUTC(log.createdAt)}
                      </td>

                      <td className="py-4 px-6">
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                          {log.action}
                        </span>
                      </td>

                      <td className="py-4 px-6 font-semibold text-[#233D32]">
                        {log.entity}{' '}
                        {log.entityId
                          ? `(#${log.entityId.slice(0, 8)})`
                          : ''}
                      </td>

                      <td className="py-4 px-6 text-[#292D2A]/80 font-sans">
                        {log.actor
                          ? `${log.actor.name} (${log.actor.email})`
                          : 'System Bootstrapper'}
                      </td>

                      <td className="py-4 px-6">
                        {log.metadata ? (
                          <button
                            type="button"
                            onClick={() => setSelectedMetadata(log.metadata)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6B8F71] hover:underline"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View payload
                          </button>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}

              </tbody>
            </table>
          </div>

          <div className="px-6 py-3 border-t border-[#E9E2D0] bg-[#F8F7F2] text-[11px] text-gray-500">
            Showing the latest {auditLogs.length} audit records (maximum 50).
          </div>
        </div>
      )}

      {selectedMetadata !== null && (
        <MetadataViewer
          value={selectedMetadata}
          onClose={() => setSelectedMetadata(null)}
        />
      )}
    </div>
  )
}
