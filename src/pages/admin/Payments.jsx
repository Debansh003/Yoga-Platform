import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Eye,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react'
import { api } from '../../lib/api'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/dashboard/shared/Toast'
import {
  Button,
  Field,
  LoadState,
  Notice,
  Page,
  Panel,
  StatusBadge,
  TextAreaField,
} from './components/AdminUI'
import { formatPaise } from './components/adminUtils'

function getRemainingRefundablePaise(payment) {
  const reservedOrProcessed =
    payment.refunds
      ?.filter((refund) => refund.status === 'PENDING' || refund.status === 'PROCESSED')
      .reduce((sum, refund) => sum + refund.amount, 0) || 0
  return Math.max(0, payment.amount - reservedOrProcessed)
}

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-muted shrink-0">{label}</span>
      <span className="font-semibold text-text text-right break-all">{value}</span>
    </div>
  )
}

export default function Payments() {
  const queryClient = useQueryClient()
  const toast = useToast()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [methodFilter, setMethodFilter] = useState('ALL')
  const [page, setPage] = useState(1)

  const [selectedPayment, setSelectedPayment] = useState(null)
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false)
  const [refundAmountRupees, setRefundAmountRupees] = useState('')
  const [refundReason, setRefundReason] = useState('')
  const [isRefunding, setIsRefunding] = useState(false)
  const [isReconciling, setIsReconciling] = useState(false)
  const [notification, setNotification] = useState(null)

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['admin-payments-list', page, statusFilter, methodFilter, search],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        status: statusFilter,
        method: methodFilter,
      })
      if (search.trim()) params.set('search', search.trim())
      return api.get(`/api/admin/payments?${params.toString()}`)
    },
    refetchInterval: 15000,
  })

  const payments = data?.payments || []
  const pagination = data?.pagination || { page: 1, totalCount: 0, totalPages: 1 }

  const notify = (type, message) => {
    setNotification({ type, message })
  }

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams({
        export: 'csv',
        status: statusFilter,
        method: methodFilter,
      })
      if (search.trim()) params.set('search', search.trim())
      const blob = await api.get(`/api/admin/payments?${params.toString()}`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `zenflow_payments_${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast.success('CSV exported', 'Downloaded matching payments ledger.')
    } catch (err) {
      notify('error', err.message)
    }
  }

  const handleReconcilePending = async () => {
    try {
      setIsReconciling(true)
      const result = await api.post('/api/admin/payments/reconcile', {})
      const msg = result?.summary
        ? `Checked pending orders & refunds (${JSON.stringify(result.summary)}).`
        : 'Reconciliation sweep completed.'
      notify('success', msg)
      toast.success('Reconciliation complete', 'Refreshed payment ledger.')
      await queryClient.invalidateQueries({ queryKey: ['admin-payments-list'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-kpis-overview'] })
    } catch (err) {
      notify('error', err.message || 'Unable to reconcile pending payments.')
    } finally {
      setIsReconciling(false)
    }
  }

  const handleOpenRefund = (payment) => {
    setSelectedPayment(payment)
    const pendingRefund = payment.refunds?.find((refund) => refund.status === 'PENDING')
    const refundablePaise = getRemainingRefundablePaise(payment)
    setRefundAmountRupees(((pendingRefund?.amount ?? refundablePaise) / 100).toFixed(2))
    setRefundReason(pendingRefund ? pendingRefund.reason || 'Reconcile pending refund' : '')
    setIsRefundModalOpen(true)
  }

  const handleExecuteRefund = async (event) => {
    event.preventDefault()
    if (!selectedPayment) return

    const pendingRefund = selectedPayment.refunds?.find((refund) => refund.status === 'PENDING')
    const amountRupees = Number(refundAmountRupees)

    if (!amountRupees || amountRupees <= 0) {
      notify('error', 'Please enter a valid refund amount.')
      return
    }
    if (!refundReason.trim()) {
      notify('error', 'Please provide a reason for the refund.')
      return
    }

    const remainingPaise = getRemainingRefundablePaise(selectedPayment)
    const requestedPaise = pendingRefund?.amount ?? Math.round(amountRupees * 100)

    if (!Number.isSafeInteger(requestedPaise) || requestedPaise <= 0) {
      notify('error', 'Please enter a valid refund amount.')
      return
    }
    if (!pendingRefund && requestedPaise > remainingPaise) {
      notify('error', `Maximum refundable amount is ${formatPaise(remainingPaise)}.`)
      return
    }

    setIsRefunding(true)
    try {
      const result = await api.post(`/api/admin/payments/${selectedPayment.id}/refund`, {
        amount: requestedPaise,
        reason: refundReason.trim() || pendingRefund?.reason || 'Reconcile pending refund',
      })
      if (result.refundStatus === 'PROCESSED') {
        notify('success', `${formatPaise(requestedPaise)} refund completed via Razorpay.`)
      } else if (result.refundStatus === 'FAILED') {
        notify('error', 'Razorpay reported that the refund failed. The amount is available to retry.')
      } else {
        notify('pending', 'Refund is pending gateway confirmation. Check its status before retrying.')
      }
      setIsRefundModalOpen(false)
      setSelectedPayment(null)
    } catch (err) {
      if (err.body?.refundStatus === 'PENDING') {
        notify('pending', err.message || 'Refund status is pending gateway confirmation.')
      } else {
        notify('error', err.message || 'Unexpected error executing refund.')
      }
    } finally {
      setIsRefunding(false)
      await queryClient.invalidateQueries({ queryKey: ['admin-payments-list'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-kpis-overview'] })
    }
  }

  return (
    <Page
      eyebrow="FINANCE & BILLING"
      title="Payments & Refunds"
      description="Inspect Razorpay orders, export CSV ledgers, reconcile pending charges, and execute partial or full refunds."
      icon={CreditCard}
      actions={
        <>
          <Button variant="secondary" size="sm" onClick={handleReconcilePending} loading={isReconciling}>
            <RefreshCw size={14} />
            Reconcile Pending
          </Button>
          <Button variant="primary" size="sm" onClick={handleExportCsv}>
            <Download size={14} />
            Export CSV
          </Button>
        </>
      }
    >
      <div className="rounded-[18px] border border-amber/30 bg-amber-tint/70 p-3.5 text-xs flex flex-wrap items-center justify-between gap-3 text-text">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber shrink-0" />
          <span>
            <strong>Gateway Safety:</strong> Configured Razorpay mode governs live vs test refunds.
          </span>
        </div>
        <span className="inline-flex items-center gap-2 text-[11px] text-muted">
          Auto-refresh: 15s
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin text-primary' : ''}`} />
        </span>
      </div>

      {notification && (
        <Notice type={notification.type} onClose={() => setNotification(null)}>
          {notification.message}
        </Notice>
      )}

      <Panel
        actions={
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-text-subtle pointer-events-none" />
              <input
                type="text"
                aria-label="Search payments"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(1)
                }}
                placeholder="Search customer, email, order or payment ID…"
                className="w-full h-10 text-xs sm:text-sm pl-10 pr-4 rounded-xl border border-border-subtle bg-canvas/70 text-text placeholder:text-text-subtle focus:outline-none focus:border-primary"
              />
            </div>

            <select
              aria-label="Payment status filter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
              className="h-10 px-3 rounded-xl border border-border-subtle bg-canvas/70 text-xs font-semibold text-text outline-none focus:border-primary"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUCCEEDED">Succeeded</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
              <option value="REFUNDED">Refunded</option>
              <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
            </select>

            <select
              aria-label="Payment method filter"
              value={methodFilter}
              onChange={(event) => {
                setMethodFilter(event.target.value)
                setPage(1)
              }}
              className="h-10 px-3 rounded-xl border border-border-subtle bg-canvas/70 text-xs font-semibold text-text outline-none focus:border-primary"
            >
              <option value="ALL">All Methods</option>
              <option value="card">Card</option>
              <option value="upi">UPI</option>
              <option value="netbanking">Netbanking</option>
              <option value="wallet">Wallet</option>
            </select>

            <Button type="button" variant="secondary" size="sm" onClick={() => refetch()}>
              <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            </Button>
          </div>
        }
      >
        <LoadState
          loading={isLoading}
          error={isError ? error?.message : ''}
          empty={!isLoading && !isError && payments.length === 0}
          emptyText="No transactions match the selected criteria."
          onRetry={() => refetch()}
        />

        {!isLoading && !isError && payments.length > 0 && (
          <div className="overflow-x-auto -mx-5 sm:-mx-6">
            <table className="w-full text-left text-xs min-w-[980px]">
              <thead>
                <tr className="border-b border-border-hairline text-[11px] font-semibold text-text-subtle uppercase tracking-wider">
                  <th className="py-3 px-6">Date &amp; Time</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Gateway IDs</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {payments.map((payment) => {
                  const date = new Date(payment.createdAt)
                  const canRefund =
                    payment.status === 'SUCCEEDED' || payment.status === 'PARTIALLY_REFUNDED'
                  const hasPendingRefund = payment.refunds?.some(
                    (refund) => refund.status === 'PENDING',
                  )

                  return (
                    <tr key={payment.id} className="hover:bg-elevated/50 transition-colors">
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <div className="font-semibold text-text">
                          {date.toLocaleDateString('en-IN', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="text-[11px] text-text-subtle">
                          {date.toLocaleTimeString('en-IN', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-text">
                          {payment.user?.name || 'Student'}
                        </div>
                        <div className="text-[11px] text-muted font-mono">
                          {payment.user?.email}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-text">
                        {payment.plan?.name || 'Membership'}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-text text-sm">
                        {formatPaise(payment.amount)}
                      </td>
                      <td className="py-3.5 px-4 uppercase text-[11px] font-mono text-muted">
                        {payment.method || 'card'}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={payment.status} />
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[10px] text-muted">
                        <div>O: {payment.providerOrderId?.slice(0, 16) || '—'}</div>
                        <div>P: {payment.providerPaymentId?.slice(0, 16) || '—'}</div>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setSelectedPayment(payment)}
                          >
                            <Eye size={13} /> Details
                          </Button>
                          {canRefund && (
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => handleOpenRefund(payment)}
                            >
                              <RotateCcw size={13} />
                              {hasPendingRefund ? 'Reconcile' : 'Refund'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="pt-4 border-t border-border-hairline flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span>
            Total: <strong className="text-text">{pagination.totalCount || 0}</strong> transactions
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft size={14} /> Previous
            </Button>
            <span className="font-semibold text-text px-2">
              {page} of {pagination.totalPages || 1}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={page >= (pagination.totalPages || 1)}
              onClick={() => setPage((current) => current + 1)}
            >
              Next <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      </Panel>

      {/* Payment Details Modal */}
      <Modal
        isOpen={Boolean(selectedPayment) && !isRefundModalOpen}
        onClose={() => setSelectedPayment(null)}
        title="Payment Detail"
      >
        {selectedPayment && (
          <div className="space-y-4">
            <p className="font-mono text-xs text-text-subtle">{selectedPayment.id}</p>
            <div className="p-4 rounded-2xl bg-canvas border border-border-hairline space-y-2.5 text-xs">
              <DetailRow
                label="Customer"
                value={`${selectedPayment.user?.name || 'Student'} (${selectedPayment.user?.email || '—'})`}
              />
              <DetailRow label="Plan" value={selectedPayment.plan?.name || 'Membership'} />
              <DetailRow label="Gross Amount" value={formatPaise(selectedPayment.amount)} />
              <DetailRow label="Status" value={<StatusBadge status={selectedPayment.status} />} />
              <DetailRow label="Razorpay Order ID" value={selectedPayment.providerOrderId || '—'} />
              <DetailRow
                label="Razorpay Payment ID"
                value={selectedPayment.providerPaymentId || '—'}
              />
            </div>

            {selectedPayment.refunds?.length > 0 && (
              <div className="space-y-2 text-xs">
                <p className="font-bold uppercase tracking-wider text-rose">Refund History</p>
                {selectedPayment.refunds.map((refund) => (
                  <div
                    key={refund.id}
                    className="p-3 rounded-xl border border-rose/25 bg-rose-tint/40 flex items-center justify-between gap-3"
                  >
                    <span className="flex items-center gap-2 font-semibold text-text">
                      {formatPaise(refund.amount)}
                      <StatusBadge status={refund.status} />
                    </span>
                    <span className="font-mono text-[10px] text-muted break-all">
                      {refund.providerRefundId || refund.id}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setSelectedPayment(null)}>
                Close
              </Button>
              {(selectedPayment.status === 'SUCCEEDED' ||
                selectedPayment.status === 'PARTIALLY_REFUNDED') && (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => handleOpenRefund(selectedPayment)}
                >
                  {selectedPayment.refunds?.some((r) => r.status === 'PENDING')
                    ? 'Reconcile Pending Refund'
                    : 'Issue Refund'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Refund Modal */}
      <Modal
        isOpen={isRefundModalOpen && Boolean(selectedPayment)}
        onClose={() => setIsRefundModalOpen(false)}
        title={
          selectedPayment?.refunds?.some((refund) => refund.status === 'PENDING')
            ? 'Reconcile Pending Refund'
            : 'Issue Gateway Refund'
        }
      >
        {selectedPayment && (
          <form onSubmit={handleExecuteRefund} className="space-y-4">
            <p className="text-xs text-muted">
              {selectedPayment.plan?.name} · {selectedPayment.user?.email}
            </p>
            <Field
              label="Refund amount (₹ INR)"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={refundAmountRupees}
              onChange={(event) => setRefundAmountRupees(event.target.value)}
            />
            <TextAreaField
              label="Audit reason for refund"
              rows={2}
              required
              placeholder="e.g. Student requested class cancellation within refund policy…"
              value={refundReason}
              onChange={(event) => setRefundReason(event.target.value)}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsRefundModalOpen(false)}
                disabled={isRefunding}
              >
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={isRefunding}>
                Confirm Refund
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </Page>
  )
}
