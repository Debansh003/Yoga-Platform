import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Landmark,
  Percent,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  DataState,
  DataTable,
  Metric,
  Page,
  Panel,
  StatusBadge,
} from './components/InstructorUI'
import {
  formatCurrencyInr,
  formatDateTime,
  useApiData,
} from './components/instructorUtils'

export default function InstructorEarnings() {
  const { data, loading, error, reload } = useApiData('/api/instructor/earnings', {})
  const summary = data?.summary || {}
  const rows = data?.payouts || data?.transactions || data?.earnings || []

  const formatMoney = (value) =>
    value === null || value === undefined ? 'Unavailable' : formatCurrencyInr(value)

  return (
    <Page
      eyebrow="PAYOUTS & REVENUE"
      title="Earnings & Payouts"
      description="Track your revenue share, upcoming disbursements, and completed payout history."
      icon={Wallet}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="This month"
          value={loading ? '…' : formatMoney(summary.thisMonth)}
          detail={summary.lastMonth !== undefined ? `Last month: ${formatMoney(summary.lastMonth)}` : undefined}
          icon={Wallet}
          tone="sage"
        />
        <Metric
          label="Pending payouts"
          value={loading ? '…' : formatMoney(summary.pendingPayout)}
          detail={summary.payoutSchedule || 'Scheduled payouts'}
          icon={Clock}
          tone="amber"
        />
        <Metric
          label="Completed payouts"
          value={loading ? '…' : formatMoney(summary.completedPayout ?? summary.paid)}
          detail={summary.allTime !== undefined ? `All-time: ${formatMoney(summary.allTime)}` : undefined}
          icon={CheckCircle2}
          tone="teal"
        />
        <Metric
          label="Year to date"
          value={loading ? '…' : formatMoney(summary.yearToDate ?? 0)}
          detail={summary.revenueSharePercent ? `${summary.revenueSharePercent}% instructor share` : undefined}
          icon={TrendingUp}
          tone="sage"
        />
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-[20px] border border-border bg-surface p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-primary-tint text-primary flex items-center justify-center shrink-0">
            <Percent size={18} />
          </span>
          <div>
            <p className="text-xs text-muted">Revenue share</p>
            <p className="font-heading text-base font-semibold text-text">
              {summary.revenueSharePercent ?? 50}% per session
            </p>
          </div>
        </div>
        <div className="rounded-[20px] border border-border bg-surface p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-teal-tint text-teal flex items-center justify-center shrink-0">
            <CalendarCheck size={18} />
          </span>
          <div>
            <p className="text-xs text-muted">Payout cadence</p>
            <p className="font-heading text-base font-semibold text-text">
              {summary.payoutSchedule || 'Monthly on the 1st'}
            </p>
          </div>
        </div>
        <div className="rounded-[20px] border border-border bg-surface p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-amber-tint text-amber flex items-center justify-center shrink-0">
            <Landmark size={18} />
          </span>
          <div>
            <p className="text-xs text-muted">Payout account</p>
            <p className="font-heading text-base font-semibold text-text">
              {summary.hasPayoutDetails
                ? summary.payoutDetailsMasked || 'Verified on file'
                : 'Not configured'}
            </p>
          </div>
        </div>
      </section>

      <Panel
        title="Payout history"
        description="Settlement records for completed teaching periods."
        icon={Wallet}
      >
        <DataState
          loading={loading}
          error={error}
          empty={!rows.length}
          emptyTitle="No payout records yet"
          emptyDescription="Completed session settlements and monthly disbursements will appear here."
          onRetry={reload}
        />
        {!loading && !error && rows.length > 0 && (
          <DataTable
            rows={rows}
            columns={[
              { key: 'period', label: 'Period' },
              { key: 'sessionsCount', label: 'Sessions' },
              {
                key: 'amount',
                label: 'Amount',
                render: (row) => (
                  <span className="font-semibold text-text">{formatMoney(row.amount)}</span>
                ),
              },
              {
                key: 'status',
                label: 'Status',
                render: (row) => <StatusBadge status={row.status} />,
              },
              {
                key: 'reference',
                label: 'Reference',
                render: (row) => (
                  <span className="font-mono text-xs text-muted">{row.reference || '—'}</span>
                ),
              },
              {
                key: 'paidAt',
                label: 'Paid at',
                render: (row) => formatDateTime(row.paidAt),
              },
            ]}
          />
        )}
      </Panel>
    </Page>
  )
}
