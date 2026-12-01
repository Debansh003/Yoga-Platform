import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Check,
  Copy,
  Eye,
  FileText,
  RefreshCw,
  Search,
} from 'lucide-react'
import { api } from '../../lib/api'
import Modal from '../../components/ui/Modal'
import {
  Button,
  LoadState,
  Page,
  Panel,
} from './components/AdminUI'

function formatUTC(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Invalid date'
  return date.toISOString().replace('T', ' ').slice(0, 19)
}

export default function Audit() {
  const [selectedMetadata, setSelectedMetadata] = useState(null)
  const [copied, setCopied] = useState(false)
  const [query, setQuery] = useState('')

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => api.get('/api/admin/audit'),
    refetchInterval: 30000,
  })

  const auditLogs = data?.auditLogs || []
  const filteredLogs = auditLogs.filter((log) => {
    const haystack = `${log.action || ''} ${log.entity || ''} ${log.entityId || ''} ${log.actor?.name || ''} ${log.actor?.email || ''}`.toLowerCase()
    return haystack.includes(query.trim().toLowerCase())
  })

  async function copyMetadata() {
    if (!selectedMetadata) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(selectedMetadata, null, 2))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <Page
      eyebrow="SECURITY LEDGER"
      title="Audit Trail"
      description="Tamper-evident ledger of role assignments, instructor approvals, refunds, and administrative mutations."
      icon={FileText}
      actions={
        <Button variant="secondary" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
          Refresh
        </Button>
      }
    >
      <Panel
        title="Immutable audit records"
        description="Auto-refreshes every 30 seconds."
        icon={FileText}
        actions={
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle" />
            <input
              aria-label="Filter audit logs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter action, entity, or actor…"
              className="h-9 rounded-xl border border-border-subtle bg-canvas/70 pl-8 pr-3 text-xs text-text placeholder:text-text-subtle outline-none focus:border-primary"
            />
          </div>
        }
      >
        <LoadState
          loading={isLoading}
          error={isError ? error?.message : ''}
          empty={!isLoading && !isError && filteredLogs.length === 0}
          emptyText="No audit log entries match your filter."
          onRetry={() => refetch()}
        />

        {!isLoading && !isError && filteredLogs.length > 0 && (
          <div className="overflow-x-auto -mx-5 sm:-mx-6">
            <table className="w-full text-left text-xs min-w-[850px]">
              <thead>
                <tr className="border-b border-border-hairline text-[11px] font-semibold text-text-subtle uppercase tracking-wider">
                  <th className="py-3 px-6">Timestamp (UTC)</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Target Entity</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-6 text-right">Payload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-elevated/50 transition-colors font-mono">
                    <td className="py-3.5 px-6 text-muted whitespace-nowrap">
                      {formatUTC(log.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-amber-tint text-amber border border-amber/25 font-semibold">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-text">
                      {log.entity}{' '}
                      {log.entityId ? `(#${log.entityId.slice(0, 8)})` : ''}
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      {log.actor ? (
                        <div>
                          <p className="font-semibold text-text">{log.actor.name}</p>
                          <p className="text-[11px] font-mono text-muted">{log.actor.email}</p>
                        </div>
                      ) : (
                        <span className="text-muted">System Bootstrapper</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right font-sans">
                      {log.metadata ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setCopied(false)
                            setSelectedMetadata(log.metadata)
                          }}
                        >
                          <Eye size={13} /> Inspect
                        </Button>
                      ) : (
                        <span className="text-text-subtle">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Modal
        isOpen={Boolean(selectedMetadata)}
        onClose={() => setSelectedMetadata(null)}
        title="Audit Metadata Payload"
      >
        {selectedMetadata && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button type="button" variant="secondary" size="sm" onClick={copyMetadata}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied JSON' : 'Copy JSON'}
              </Button>
            </div>
            <pre className="max-h-96 overflow-auto p-4 rounded-2xl bg-[#0E1512] text-[#E8EFE9] font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words">
              {JSON.stringify(selectedMetadata, null, 2)}
            </pre>
          </div>
        )}
      </Modal>
    </Page>
  )
}
