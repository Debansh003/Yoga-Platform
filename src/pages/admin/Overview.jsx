
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  DollarSign,
  Users,
  UserPlus,
  RefreshCw,
  Percent,
  Calendar,
  Radio,
  FileText,
  HelpCircle,
  ChevronRight,
  TrendingUp,
  UserCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'

const metrics = [
  {
    key: 'totalUsers',
    label: 'Total Users',
    description: 'All platform accounts',
    tooltip: 'Current non-deleted and deleted user account records.',
    icon: Users,
  },
  {
    key: 'activeStudents',
    label: 'Active Students',
    description: 'Student accounts',
    tooltip: 'Users with STUDENT role and no deletedAt value.',
    icon: UserPlus,
  },
  {
    key: 'approvedInstructors',
    label: 'Approved Instructors',
    description: 'Active teaching accounts',
    tooltip: 'Instructor profiles with APPROVED status and isActive=true.',
    icon: UserCheck,
  },
  {
    key: 'activeClasses',
    label: 'Active Classes',
    description: 'Enabled class series',
    tooltip: 'YogaClass records with isActive=true.',
    icon: Calendar,
  },
  {
    key: 'mrr',
    label: 'MRR',
    description: 'Monthly Recurring Revenue',
    tooltip: 'Monthly-normalized recurring plan prices for ACTIVE subscriptions. TRIALING subscriptions are not counted.',
    currency: true,
    icon: RefreshCw,
  },
  {
    key: 'activeMembers',
    label: 'Active Members',
    description: 'Practitioners with active access',
    tooltip: 'Total practitioners with active paid or trialing memberships.',
    icon: Users,
  },
  {
    key: 'newSignups',
    label: 'New Signups',
    description: 'Account registrations this month',
    tooltip: 'Newly registered accounts in the selected period.',
    icon: UserPlus,
  },
  {
    key: 'trialConversion',
    label: 'Trial Conversion',
    description: 'Trials transitioning to paid plans',
    tooltip: 'Trials that became paid divided by trials ended in the period.',
    icon: TrendingUp,
  },
  {
    key: 'monthlyChurn',
    label: 'Monthly Churn',
    description: 'Well below SaaS benchmark (5%)',
    tooltip: 'Subscriptions cancelled or expired divided by active subscriptions at the start.',
    icon: Percent,
  },
  {
    key: 'arpu',
    label: 'ARPU',
    description: 'Blended average per active student',
    tooltip: 'Average Revenue Per User across the active cohort.',
    icon: DollarSign,
  },
  {
    key: 'attendanceRate',
    label: 'Attendance Rate',
    description: 'Actual attendee show rate',
    tooltip: 'Attendance rate across scheduled sessions.',
    icon: Calendar,
  },
  {
    key: 'classFillRate',
    label: 'Class Fill Rate',
    description: 'Studio seat capacity utilization',
    tooltip: 'Booked seats divided by capacity across sessions.',
    icon: Radio,
  },
]

function formatCurrency(value) {
  if (value == null) return 'Unavailable'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
}

function MetricCard({ metric, kpis }) {
  const Icon = metric.icon
  const value = kpis[metric.key]
  const change = kpis[`${metric.key}Change`]
  const displayValue = value == null
    ? 'Unavailable'
    : metric.currency
      ? formatCurrency(value)
      : value

  return (
    <div className="p-5 rounded-2xl bg-white border border-[#E9E2D0] shadow-sm space-y-2 hover:border-[#6B8F71] transition-all">
      <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-[#6B8F71]" />
          <span className="font-bold uppercase tracking-wider">{metric.label}</span>
          <span title={metric.tooltip} className="cursor-help">
            <HelpCircle className="w-3.5 h-3.5 text-gray-400" />
          </span>
        </div>

        {change && (
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
            {change}
          </span>
        )}
      </div>

      <p className="font-serif text-2xl sm:text-3xl font-bold text-[#233D32]">
        {displayValue}
      </p>

      <p className="text-[11px] text-gray-400">{metric.description}</p>
    </div>
  )
}

export default function Overview() {
  const [period, setPeriod] = useState('30d')
  const periodBadge = period === '7d' ? '7D' : period === 'year' ? 'YTD' : '30D'
  const signupDescription =
    period === '7d'
      ? 'Account registrations in the last 7 days'
      : period === 'year'
        ? 'Account registrations year to date'
        : 'Account registrations in the last 30 days'

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-kpis-overview', period],
    queryFn: async () => {
      return api.get(
        `/api/admin/metrics/overview?period=${encodeURIComponent(period)}`
      )
    },
  })

  const kpis = data?.kpis || {}
  const alerts = data?.alerts || []
  const auditLogs = data?.recentAuditLogs || []
  const funnel = data?.funnel || null

  return (
    <div className="space-y-8">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#233D32]">
            Executive Metrics & Operations
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Comprehensive platform telemetry: financial performance, member acquisition funnels, studio utilization, and active alerts.
          </p>
        </div>

        <select
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          className="text-xs px-3 py-2 rounded-xl border border-[#E9E2D0] bg-white font-semibold"
        >
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
          <option value="year">Year to Date (YTD)</option>
        </select>
      </div>

      {isLoading && (
        <p className="text-sm text-gray-500">Loading dashboard metrics...</p>
      )}

      {isError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          <p className="font-semibold">Unable to load live dashboard data.</p>
          <p className="mt-1">{error.message}</p>
          <button onClick={() => refetch()} className="underline mt-2">
            Retry
          </button>
        </div>
      )}

      {/* Nine original KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((metric) => (
          <MetricCard
            key={metric.key}
            metric={
              metric.key === 'newSignups'
                ? { ...metric, description: signupDescription }
                : metric
            }
            kpis={kpis}
          />
        ))}

        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#233D32] to-[#172922] text-white shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-white/70">
            <span className="font-bold uppercase tracking-wider">
              Net Platform Revenue
            </span>
            <span className="text-[10px] font-bold bg-[#6B8F71] px-2 py-0.5 rounded-full">
              {periodBadge}
            </span>
          </div>
          <p className="font-serif text-2xl sm:text-3xl font-bold">
            {formatCurrency(kpis.totalRevenue)}
          </p>
          <p className="text-[11px] text-white/70">
            Recurring + Class pack invoices
          </p>
        </div>
      </div>

      {/* Acquisition funnel and operational alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <section className="lg:col-span-2 p-6 rounded-3xl bg-white border border-[#E9E2D0] space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
            <h2 className="font-serif font-bold text-base text-[#233D32]">
              Practitioner Acquisition Funnel
            </h2>
            <span className="text-xs text-gray-500">
              {funnel?.medianCompletionSec != null
                ? `Median completion: ${funnel.medianCompletionSec}s`
                : 'Live Activation Funnel'}
            </span>
          </div>

          {funnel ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Onboarding Started', value: funnel.onboardingStarted },
                  { label: 'Quiz Completed', value: funnel.onboardingCompleted },
                  { label: 'Quiz Skipped', value: funnel.onboardingSkipped },
                  { label: 'Trials Started', value: funnel.trialStarted },
                  { label: 'First-Booking Shown', value: funnel.firstBookingShown },
                  { label: 'First Booking Made', value: funnel.firstBookingMade },
                ].map((stage) => {
                  const pct =
                    funnel.onboardingStarted > 0
                      ? Math.round((stage.value / funnel.onboardingStarted) * 100)
                      : 0
                  return (
                    <div
                      key={stage.label}
                      className="p-3.5 rounded-2xl bg-[#FAF6ED]/70 border border-[#E9E2D0]"
                    >
                      <p className="text-[11px] font-semibold text-gray-500">{stage.label}</p>
                      <div className="flex items-baseline justify-between mt-1">
                        <span className="font-serif text-xl font-bold text-[#233D32]">
                          {stage.value}
                        </span>
                        <span className="text-[11px] font-semibold text-[#47664A]">{pct}%</span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {funnel.steps?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Per-Step Completion & Drop-Off
                  </p>
                  <div className="space-y-2">
                    {funnel.steps.map((step) => {
                      const widthPct =
                        funnel.onboardingStarted > 0
                          ? Math.min(100, Math.round((step.count / funnel.onboardingStarted) * 100))
                          : 0
                      return (
                        <div key={step.stepId} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium capitalize text-gray-700">
                              {step.stepId.replaceAll('_', ' ')}
                            </span>
                            <span className="text-gray-500">
                              {step.count} completed · {step.dropOffPercent}% drop-off
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#47664A]"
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
            <p className="text-sm text-gray-500">Waiting for live metrics.</p>
          )}
        </section>

        <section className="p-6 rounded-3xl bg-white border border-[#E9E2D0] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif font-bold text-base text-[#233D32]">
              Operational Alerts
            </h2>
            <span className="w-2 h-2 rounded-full bg-amber-500" />
          </div>

          <div className="space-y-3">
            {alerts.map((alert) => (
              <div
                key={alert.id || alert.title}
                className={`p-3.5 rounded-2xl border space-y-1 ${
                  alert.type === 'critical' || alert.type === 'warning'
                    ? 'bg-amber-50 border-amber-200'
                    : alert.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-blue-50 border-blue-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span>{alert.title}</span>
                  <span className="text-[10px]">{alert.status || alert.type}</span>
                </div>

                <p className="text-[11px] text-gray-600">
                  {alert.description}
                </p>

                {alert.href && (
                  <Link
                    to={alert.href}
                    className="inline-flex items-center gap-1 text-[11px] font-bold underline mt-1"
                  >
                    {alert.action || 'View details'}
                    <ChevronRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent administrative audit trail */}
      <section className="p-6 rounded-3xl bg-white border border-[#E9E2D0] shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#6B8F71]" />
            <h2 className="font-serif font-bold text-base text-[#233D32]">
              Recent Administrative Audit Trail
            </h2>
          </div>

          <Link
            to="/admin/audit"
            className="text-xs font-semibold text-[#6B8F71] hover:underline"
          >
            View Immutable Logs
          </Link>
        </div>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-gray-500 py-3">
            No audit log entries are available.
          </p>
        ) : (
          <div className="divide-y divide-gray-100 text-xs">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-gray-100">
                    {log.action}
                  </span>
                  <span className="font-medium text-gray-900">
                    {log.entity} target modified
                  </span>
                </div>

                <div className="flex items-center gap-4 text-gray-400 text-[11px]">
                  <span>By {log.actorEmail}</span>
                  <span>
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
