
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CreditCard,
  Search,
  Download,
  AlertCircle,
  RefreshCw,
  X,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react'
import { api } from '../../lib/api'

function formatRupees(paise) {
  if (!paise) return '₹0'

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(paise / 100)
}

function getRemainingRefundablePaise(payment) {
  const reservedOrProcessed = payment.refunds
    ?.filter((refund) => refund.status === 'PENDING' || refund.status === 'PROCESSED')
    .reduce((sum, refund) => sum + refund.amount, 0) || 0

  return Math.max(0, payment.amount - reservedOrProcessed)
}

function StatusPill({ status }) {
  const styles = {
    SUCCEEDED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    FAILED: 'bg-red-50 text-red-700 border-red-200',
    REFUNDED: 'bg-gray-100 text-gray-700 border-gray-200',
    PARTIALLY_REFUNDED: 'bg-orange-50 text-orange-700 border-orange-200',
    PROCESSED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  }

  return (
    <span
      className={`inline-flex px-2 py-1 rounded-full border text-[10px] font-bold ${styles[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}
    >
      {status}
    </span>
  )
}

function PaymentModal({
  payment,
  onClose,
  onRefund,
}) {
  if (!payment) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">

        <button
          type="button"
          onClick={onClose}
          aria-label="Close payment details"
          className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-900"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E1EDDD] text-[#47664A] flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>

          <div>
            <h3 className="text-lg font-bold text-gray-900">
              Payment Detail
            </h3>

            <p className="font-mono text-xs text-gray-400">
              {payment.id}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3 text-xs">
          <DetailRow
            label="Customer"
            value={`${payment.user?.name || 'Student'} (${payment.user?.email || '—'})`}
          />

          <DetailRow
            label="Plan"
            value={payment.plan?.name || 'Membership'}
          />

          <DetailRow
            label="Gross Amount"
            value={formatRupees(payment.amount)}
          />

          <DetailRow
            label="Payment Status"
            value={<StatusPill status={payment.status} />}
          />

          <DetailRow
            label="Razorpay Order ID"
            value={payment.providerOrderId || '—'}
          />

          <DetailRow
            label="Razorpay Payment ID"
            value={payment.providerPaymentId || '—'}
          />
        </div>

        {payment.refunds?.length > 0 && (
          <div className="space-y-2 text-xs">
            <h4 className="font-bold uppercase tracking-wider text-rose-600">
              Refund History
            </h4>

            {payment.refunds.map((refund) => (
              <div
                key={refund.id}
                className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 flex justify-between gap-3"
              >
                <span className="flex items-center gap-2">
                  {formatRupees(refund.amount)}
                  <StatusPill status={refund.status} />
                </span>

                <span className="font-mono text-[10px] text-gray-500 break-all">
                  {refund.providerRefundId || refund.id}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs border border-gray-300"
          >
            Close
          </button>

          {(
            payment.status === 'SUCCEEDED' ||
            payment.status === 'PARTIALLY_REFUNDED'
          ) && (
            <button
              type="button"
              onClick={() => onRefund(payment)}
              className="rounded-xl px-4 py-2 text-xs bg-rose-600 hover:bg-rose-700 text-white"
            >
              {payment.refunds?.some((refund) => refund.status === 'PENDING')
                ? 'Reconcile Pending Refund'
                : 'Issue Refund'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-gray-500 shrink-0">{label}</span>

      <span className="font-semibold text-gray-900 text-right break-all">
        {value}
      </span>
    </div>
  )
}

export default function Payments() {
  const queryClient = useQueryClient()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [methodFilter, setMethodFilter] = useState('ALL')
  const [page, setPage] = useState(1)

  const [selectedPayment, setSelectedPayment] = useState(null)
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false)
  const [refundAmountRupees, setRefundAmountRupees] = useState('')
  const [refundReason, setRefundReason] = useState('')
  const [isRefunding, setIsRefunding] = useState(false)

  const [notification, setNotification] = useState(null)

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      'admin-payments-list',
      page,
      statusFilter,
      methodFilter,
      search,
    ],

    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        status: statusFilter,
        method: methodFilter,
      })

      if (search.trim()) {
        params.set('search', search.trim())
      }

      return api.get(`/api/admin/payments?${params.toString()}`)
    },

    refetchInterval: 15000,
  })

  const payments = data?.payments || []
  const pagination = data?.pagination || {
    page: 1,
    totalCount: 0,
    totalPages: 1,
  }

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

      if (search.trim()) {
        params.set('search', search.trim())
      }

      const blob = await api.get(
        `/api/admin/payments?${params.toString()}`,
        { responseType: 'blob' }
      )
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = `zenflow_payments_${new Date().toISOString().slice(0, 10)}.csv`

      document.body.appendChild(link)
      link.click()
      link.remove()

      URL.revokeObjectURL(url)
    } catch (error) {
      notify('error', error.message)
    }
  }

  const handleOpenRefund = (payment) => {
    setSelectedPayment(payment)

    const pendingRefund = payment.refunds?.find((refund) => refund.status === 'PENDING')
    const refundablePaise = getRemainingRefundablePaise(payment)

    setRefundAmountRupees(
      ((pendingRefund?.amount ?? refundablePaise) / 100).toFixed(2)
    )

    setRefundReason(pendingRefund ? (pendingRefund.reason || 'Reconcile pending refund') : '')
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
      notify(
        'error',
        `Maximum refundable amount is ${formatRupees(remainingPaise)}.`
      )
      return
    }

    setIsRefunding(true)

    try {
      const result = await api.post(`/api/admin/payments/${selectedPayment.id}/refund`, {
        amount: requestedPaise,
        reason: refundReason.trim() || pendingRefund?.reason || 'Reconcile pending refund',
      })

      if (result.refundStatus === 'PROCESSED') {
        notify('success', `${formatRupees(requestedPaise)} refund completed via Razorpay.`)
      } else if (result.refundStatus === 'FAILED') {
        notify('error', 'Razorpay reported that the refund failed. The amount is available to retry.')
      } else {
        notify('pending', 'Refund is pending gateway confirmation. Check its status before retrying.')
      }

      setIsRefundModalOpen(false)
      setSelectedPayment(null)
    } catch (error) {
      if (error.body?.refundStatus === 'PENDING') {
        notify('pending', error.message || 'Refund status is pending gateway confirmation.')
      } else {
        notify('error', error.message || 'Unexpected error executing refund.')
      }
    } finally {
      setIsRefunding(false)
      await queryClient.invalidateQueries({ queryKey: ['admin-payments-list'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-kpis-overview'] })
    }
  }

  return (
    <div className="space-y-6">

      {/* Original test-mode banner */}
      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-900 text-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />

          <span>
            <strong>IMPORTANT:</strong>{' '}
            The configured Razorpay mode determines whether refunds affect live funds. Verify server configuration before issuing refunds.
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] opacity-75">
            Auto-refresh: 15s
          </span>

          {isFetching && (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          )}
        </div>
      </div>

      {/* Notification */}
      {notification && (
        <div
          role="status"
          className={`p-3 rounded-xl text-xs border ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : notification.type === 'pending'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex justify-between items-center gap-3">
            <span>{notification.message}</span>

            <button
              type="button"
              onClick={() => setNotification(null)}
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Original PageHeader */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#233D32]">
            Payments & Refunds
          </h1>

          <p className="text-sm text-gray-500 mt-1">
            Comprehensive transaction ledger with real-time Razorpay order IDs,
            payment methods, and administrative refund controls.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="rounded-xl px-4 py-2 text-xs font-semibold flex items-center gap-2 border border-gray-300 bg-white hover:bg-gray-50"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Search and filters */}
      <div className="p-4 rounded-2xl bg-white border border-[#E9E2D0] flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />

          <input
            type="text"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            placeholder="Search by customer name, email, or order/payment ID..."
            className="w-full text-xs pl-9 pr-4 py-2 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:border-[#47664A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value)
              setPage(1)
            }}
            className="px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUCCEEDED">Succeeded</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
            <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
          </select>

          <select
            value={methodFilter}
            onChange={(event) => {
              setMethodFilter(event.target.value)
              setPage(1)
            }}
            className="px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 font-medium"
          >
            <option value="ALL">All Methods</option>
            <option value="card">Card</option>
            <option value="upi">UPI</option>
            <option value="netbanking">Netbanking</option>
            <option value="wallet">Wallet</option>
          </select>

          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-xl px-3 py-2 border border-gray-300 bg-white"
            aria-label="Refresh payments"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Error */}
      {isError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4" />
            Failed to load payments
          </div>

          <p className="mt-2">{error?.message}</p>

          <button
            type="button"
            onClick={() => refetch()}
            className="mt-2 underline font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Payments table */}
      <div className="bg-white border border-[#E9E2D0] rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[1000px]">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/70 text-gray-500 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Gateway IDs</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    Loading payments ledger...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    No transactions match the selected criteria.
                  </td>
                </tr>
              ) : (
                payments.map((payment) => {
                  const date = new Date(payment.createdAt)

                  return (
                    <tr key={payment.id} className="hover:bg-gray-50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-gray-900">
                          {date.toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </div>

                        <div className="text-[11px] text-gray-400">
                          {date.toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-gray-900">
                          {payment.user?.name || 'Student'}
                        </div>

                        <div className="text-[11px] text-gray-400">
                          {payment.user?.email}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-gray-800">
                        {payment.plan?.name || 'Membership'}
                      </td>

                      <td className="py-3.5 px-4 font-bold text-gray-900">
                        {formatRupees(payment.amount)}
                      </td>

                      <td className="py-3.5 px-4 uppercase text-[11px] font-mono text-gray-500">
                        {payment.method || 'card'}
                      </td>

                      <td className="py-3.5 px-4">
                        <StatusPill status={payment.status} />
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[10px] text-gray-500">
                        <div>O: {payment.providerOrderId?.slice(0, 16) || '—'}</div>
                        <div>P: {payment.providerPaymentId?.slice(0, 16) || '—'}</div>
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPayment(payment)}
                          className="text-[11px] font-semibold text-[#47664A] hover:underline"
                        >
                          Details
                        </button>

                        {(
                          payment.status === 'SUCCEEDED' ||
                          payment.status === 'PARTIALLY_REFUNDED'
                        ) && (
                          <button
                            type="button"
                            onClick={() => handleOpenRefund(payment)}
                            className="text-[11px] font-semibold text-rose-600 hover:underline"
                          >
                            {payment.refunds?.some((refund) => refund.status === 'PENDING')
                              ? 'Reconcile'
                              : 'Refund'}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Original pagination */}
        <div className="p-4 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
          <div>
            Total: <strong>{pagination.totalCount || 0}</strong> transactions
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-lg px-3 py-1.5 border border-gray-300 disabled:opacity-40"
            >
              Previous
            </button>

            <span className="font-semibold text-gray-900">
              {page} of {pagination.totalPages || 1}
            </span>

            <button
              type="button"
              disabled={page >= (pagination.totalPages || 1)}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg px-3 py-1.5 border border-gray-300 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Payment details */}
      {selectedPayment && !isRefundModalOpen && (
        <PaymentModal
          payment={selectedPayment}
          onClose={() => setSelectedPayment(null)}
          onRefund={handleOpenRefund}
        />
      )}

      {/* Refund modal */}
      {isRefundModalOpen && selectedPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white border border-gray-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
                <RotateCcw className="w-5 h-5" />
              </div>

              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {selectedPayment.refunds?.some((refund) => refund.status === 'PENDING')
                    ? 'Reconcile Pending Refund'
                    : 'Issue Gateway Refund'}
                </h3>

                <p className="text-xs text-gray-400">
                  {selectedPayment.plan?.name} • {selectedPayment.user?.email}
                </p>
              </div>
            </div>

            <form onSubmit={handleExecuteRefund} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Refund Amount (₹ INR)
                </label>

                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={refundAmountRupees}
                  onChange={(event) => setRefundAmountRupees(event.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 font-bold"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold uppercase tracking-wider text-gray-500 mb-1">
                  Audit Reason for Refund
                </label>

                <textarea
                  rows={2}
                  value={refundReason}
                  onChange={(event) => setRefundReason(event.target.value)}
                  placeholder="e.g. Student requested class schedule cancellation within policy..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50"
                  required
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsRefundModalOpen(false)}
                  disabled={isRefunding}
                  className="rounded-xl px-4 py-2 border border-gray-300"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isRefunding}
                  className="rounded-xl px-4 py-2 font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
                >
                  {isRefunding ? 'Processing Refund...' : 'Confirm Refund'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
