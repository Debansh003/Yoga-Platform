import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useOutletContext } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  GraduationCap,
  Info,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { api } from '../../lib/api'
import {
  Button,
  FilterTabs,
  LoadState,
  Metric,
  Page,
  Panel,
  StatusBadge,
} from './components/AdminUI'
import { formatAdminDate, formatInr } from './components/adminUtils'

export default function Overview() {
  const outletContext = useOutletContext() || {}
  const admin = outletContext.admin || null
  const [period, setPeriod] = useState('30d')

  const periodBadge = period === '7d' ? '7D' : period === 'year' ? 'YTD' : '30D'
  const periodPhrase =
    period === '7d' ? 'last 7 days' : period === 'year' ? 'year to date' : 'last 30 days'

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['admin-kpis-overview', period],
    queryFn: () => api.get(`/api/admin/metrics/overview?period=${encodeURIComponent(period)}`),
  })

  const kpis = data?.kpis || {}
  const alerts = data?.alerts || []
  const auditLogs = data?.recentAuditLogs || []
  const funnel = data?.funnel || null

  const firstName = admin?.name?.split(' ')[0] || 'Administrator'

  const metricCards = [
    {
      label: 'Total Users',
      value: isLoading ? '…' : kpis.totalUsers ?? '—',
      detail: 'All registered accounts',
      icon: Users,
      tone: 'sage',
      to: '/admin/users',
    },
    {
      label: 'Active Students',
      value: isLoading ? '…' : kpis.activeStudents ?? '—',
      detail: 'Non-deleted STUDENT accounts',
      icon: UserPlus,
      tone: 'teal',
      to: '/admin/users',
    },
    {
      label: 'Approved Instructors',
      value: isLoading ? '…' : kpis.approvedInstructors ?? '—',
      detail: 'Active certified teachers',
      icon: UserCheck,
      tone: 'sage',
      to: '/admin/instructor-applications',
    },
    {
      label: 'Pending Instructors',
      value: isLoading ? '…' : kpis.pendingApplications ?? 0,
      detail: 'Awaiting credential review',
      icon: GraduationCap,
      tone: (kpis.pendingApplications || 0) > 0 ? 'amber' : 'teal',
      to: '/admin/instructor-applications',
    },
    {
      label: 'Active Classes',
      value: isLoading ? '…' : kpis.activeClasses ?? '—',
      detail: 'Published curriculum series',
      icon: BookOpen,
      tone: 'sage',
      to: '/admin/classes',
    },
    {
      label: 'Upcoming Sessions',
      value: isLoading ? '…' : kpis.upcomingSessions ?? 0,
      detail: 'Scheduled future classes',
      icon: Calendar,
      tone: 'teal',
      to: '/admin/classes',
    },
    {
      label: 'New Signups',
      value: isLoading ? '…' : kpis.newSignups ?? 0,
      detail: `Registrations (${periodPhrase})`,
      icon: TrendingUp,
      tone: 'sage',
      to: '/admin/users',
    },
    {
      label: 'Period Bookings',
      value: isLoading ? '…' : kpis.periodBookings ?? 0,
      detail: `Bookings created (${periodPhrase})`,
      icon: Activity,
      tone: 'amber',
      to: '/admin/payments',
    },
  ]

  return (
    <Page
      eyebrow="EXECUTIVE TELEMETRY"
      title={`Studio Command, ${firstName}.`}
      description="Monitor real-time platform revenue, practitioner onboarding funnels, instructor approvals, and gateway health."
      icon={LayoutDashboard}
      actions={
        <>
          <FilterTabs
            value={period}
            onChange={setPeriod}
            options={[
              { value: '7d', label: '7D' },
              { value: '30d', label: '30D' },
              { value: 'year', label: 'YTD' },
            ]}
          />
          <Button variant="secondary" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </Button>
        </>
      }
    >
      {isError && (
        <LoadState loading={false} error={error?.message} onRetry={() => refetch()} />
      )}

      {/* Executive Hero Spotlight + Operational Alerts (5-col Student/Instructor pattern) */}
      <section className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className="xl:col-span-3 relative overflow-hidden rounded-[22px] bg-[#344C3B] text-white p-6 sm:p-8 flex flex-col justify-between shadow-sm">
          <div className="absolute -right-12 -top-16 w-72 h-72 rounded-full bg-white/5 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-20 w-56 h-56 rounded-full bg-[#C5D9C1]/10 blur-2xl pointer-events-none" />

          <div className="relative space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-[#C5D9C1] uppercase">
                <Wallet size={13} />
                NET PLATFORM REVENUE
              </span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold tracking-wider">
                {periodBadge}
              </span>
            </div>

            <div>
              <p className="font-heading text-3xl sm:text-4xl font-semibold tracking-tight">
                {isLoading ? '…' : formatInr(kpis.totalRevenue)}
              </p>
              <p className="text-xs sm:text-sm text-white/75 mt-1">
                Collected payments net of processed refunds ({periodPhrase}).
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/15">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/65">MRR</p>
                <p className="font-heading text-lg sm:text-xl font-semibold mt-0.5">
                  {isLoading ? '…' : formatInr(kpis.mrr)}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/65">Active Members</p>
                <p className="font-heading text-lg sm:text-xl font-semibold mt-0.5">
                  {isLoading ? '…' : kpis.activeMembers ?? 0}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-white/65">ARPU</p>
                <p className="font-heading text-lg sm:text-xl font-semibold mt-0.5">
                  {isLoading ? '…' : kpis.arpu || '—'}
                </p>
              </div>
            </div>
          </div>

          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/admin/payments"
              className="inline-flex items-center gap-2 rounded-[14px] bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#29352F] hover:bg-[#FAF6ED] transition-colors"
            >
              <CreditCard size={15} />
              Payments &amp; Refunds
            </Link>
            <Link
              to="/admin/plans"
              className="inline-flex items-center gap-2 rounded-[14px] border border-white/25 bg-white/10 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors"
            >
              Manage Plans
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>

        {/* Live Operational Alerts */}
        <div className="xl:col-span-2 bg-surface rounded-[22px] border border-border p-6 flex flex-col justify-between shadow-sm dark:shadow-none">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold tracking-[0.2em] text-primary uppercase">
                OPERATIONAL ALERTS
              </p>
              <StatusBadge
                status={
                  alerts.some((a) => a.type === 'critical')
                    ? 'CRITICAL'
                    : alerts.some((a) => a.type === 'warning')
                      ? 'WARNING'
                      : 'HEALTHY'
                }
              />
            </div>

            {isLoading ? (
              <p className="text-xs text-muted py-4">Checking live telemetry alerts…</p>
            ) : alerts.length ? (
              <div className="space-y-3">
                {alerts.map((alert) => {
                  const isWarn = alert.type === 'warning' || alert.type === 'critical'
                  const Icon = isWarn ? AlertTriangle : alert.type === 'success' ? CheckCircle2 : Info
                  return (
                    <Link
                      key={alert.id || alert.title}
                      to={alert.href || '/admin'}
                      className={`block rounded-2xl border p-3.5 transition-all hover:-translate-y-0.5 ${
                        isWarn
                          ? 'border-amber/30 bg-amber-tint/60'
                          : 'border-border-hairline bg-canvas/60 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-text">
                        <span className="flex items-center gap-2">
                          <Icon size={15} className={isWarn ? 'text-amber' : 'text-primary'} />
                          {alert.title}
                        </span>
                        <ArrowRight size={14} className="text-muted" />
                      </div>
                      <p className="mt-1.5 text-[11px] text-muted leading-relaxed">
                        {alert.description}
                      </p>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <p className="text-xs text-muted py-4">No active operational alerts.</p>
            )}
          </div>

          <Link
            to="/admin/health"
            className="mt-5 flex items-center justify-center gap-2 w-full py-3 rounded-[14px] bg-primary-tint text-primary font-semibold text-sm hover:opacity-90 transition-opacity"
          >
            Inspect Webhook Telemetry
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Interactive Platform KPI Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-semibold text-text">
            Platform Health &amp; Growth
          </h2>
          <span className="text-xs text-muted">Click any card to inspect records</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {metricCards.map((card) => (
            <Metric key={card.label} {...card} />
          ))}
        </div>
      </section>

      {/* Practitioner Acquisition Funnel + Recent Audit Trail */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel
          className="lg:col-span-2"
          title="Practitioner Acquisition Funnel"
          description={
            funnel?.medianCompletionSec != null
              ? `Median onboarding completion: ${funnel.medianCompletionSec}s`
              : `Onboarding and first-booking conversion (${periodPhrase}).`
          }
          icon={TrendingUp}
        >
          {funnel ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Onboarding Started', value: funnel.onboardingStarted },
                  { label: 'Quiz Completed', value: funnel.onboardingCompleted },
                  { label: 'Quiz Skipped', value: funnel.onboardingSkipped },
                  { label: 'Trials Started', value: funnel.trialStarted },
                  { label: 'First Booking Shown', value: funnel.firstBookingShown },
                  { label: 'First Booking Made', value: funnel.firstBookingMade },
                ].map((stage) => {
                  const pct =
                    funnel.onboardingStarted > 0
                      ? Math.round((stage.value / funnel.onboardingStarted) * 100)
                      : 0
                  return (
                    <div
                      key={stage.label}
                      className="rounded-2xl border border-border-hairline bg-canvas/60 p-3.5"
                    >
                      <p className="text-[11px] font-semibold text-muted">{stage.label}</p>
                      <div className="flex items-baseline justify-between mt-1.5">
                        <span className="font-heading text-xl font-semibold text-text">
                          {stage.value}
                        </span>
                        <span className="rounded-full bg-primary-tint px-2 py-0.5 text-[11px] font-bold text-primary">
                          {pct}%
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {funnel.steps?.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-border-hairline">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Per-step completion &amp; drop-off
                  </p>
                  <div className="space-y-2.5">
                    {funnel.steps.map((step) => {
                      const widthPct =
                        funnel.onboardingStarted > 0
                          ? Math.min(100, Math.round((step.count / funnel.onboardingStarted) * 100))
                          : 0
                      return (
                        <div key={step.stepId} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium capitalize text-text">
                              {step.stepId.replaceAll('_', ' ')}
                            </span>
                            <span className="text-muted">
                              {step.count} completed · {step.dropOffPercent}% drop-off
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-elevated overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted py-4">Waiting for live funnel events.</p>
          )}
        </Panel>

        <Panel
          title="Recent Audit Trail"
          description="Latest administrative state changes."
          icon={FileText}
          actions={
            <Link
              to="/admin/audit"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              All logs <ArrowRight size={14} />
            </Link>
          }
        >
          {auditLogs.length === 0 ? (
            <p className="text-xs text-muted py-6 text-center">
              No administrative audit entries recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-border-hairline">
              {auditLogs.map((log) => (
                <li key={log.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-amber-tint px-2 py-0.5 font-mono text-[10px] font-bold text-amber">
                      {log.action}
                    </span>
                    <span className="text-[11px] text-text-subtle">
                      {formatAdminDate(log.timestamp, true)}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-text">
                    {log.entity} updated by <span className="font-mono text-muted">{log.actorEmail}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>

      {/* Quick Admin Actions */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-semibold text-text">Quick Administration</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
          {[
            {
              title: 'Instructor Queue',
              description: 'Review applications, credentials, and approvals.',
              icon: GraduationCap,
              to: '/admin/instructor-applications',
              tone: 'bg-amber-tint text-amber',
            },
            {
              title: 'Users & Memberships',
              description: 'Manage RBAC roles, status, and complimentary grants.',
              icon: Users,
              to: '/admin/users',
              tone: 'bg-primary-tint text-primary',
            },
            {
              title: 'Payments & Refunds',
              description: 'Audit Razorpay transactions, exports, and refunds.',
              icon: ShieldCheck,
              to: '/admin/payments',
              tone: 'bg-teal-tint text-teal',
            },
            {
              title: 'System Webhooks',
              description: 'Inspect webhook health and replay failed events.',
              icon: Activity,
              to: '/admin/health',
              tone: 'bg-primary-tint text-primary',
            },
          ].map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.title}
                to={item.to}
                className="group bg-surface border border-border rounded-[20px] p-5 hover:border-primary/50 hover:-translate-y-0.5 transition-all shadow-sm dark:shadow-none"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.tone}`}>
                  <Icon size={19} />
                </div>
                <h3 className="font-semibold text-sm text-text mt-4 flex items-center justify-between">
                  {item.title}
                  <ArrowRight
                    size={15}
                    className="text-text-subtle group-hover:text-primary group-hover:translate-x-0.5 transition-all"
                  />
                </h3>
                <p className="text-xs text-muted mt-1 leading-relaxed">{item.description}</p>
              </Link>
            )
          })}
        </div>
      </section>
    </Page>
  )
}
