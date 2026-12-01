import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  LayoutDashboard,
  Plus,
  Radio,
  Sparkles,
  Star,
  Users,
  Video,
  Wallet,
} from 'lucide-react'
import {
  DataState,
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

export default function InstructorOverview() {
  const outletContext = useOutletContext() || {}
  const instructor = outletContext.instructor || null
  const { data, loading, error, reload } = useApiData('/api/instructor/overview', {})
  const [selectedSpotlightIdx, setSelectedSpotlightIdx] = useState(0)

  const summary = data?.summary || {}
  const kpis = data?.kpis || {}
  const todaySessions = Array.isArray(data?.todaySessions) ? data.todaySessions : []
  const upcomingWeek = Array.isArray(data?.upcomingWeek) ? data.upcomingWeek : []
  const actionItems = data?.actionItems || {}
  const recentReviews = Array.isArray(data?.recentReviews) ? data.recentReviews : []

  const spotlightList = todaySessions.length ? todaySessions : upcomingWeek
  const safeSpotlightIdx =
    selectedSpotlightIdx < spotlightList.length ? selectedSpotlightIdx : 0
  const spotlightSession = spotlightList[safeSpotlightIdx] || null

  const firstName = instructor?.name?.split(' ')[0] || 'Instructor'
  const totalAlerts =
    (actionItems.pendingDisputes || 0) + (actionItems.pendingSubstitutes || 0)

  const kpiCards = [
    {
      label: 'Upcoming Sessions',
      value: loading ? '…' : summary.upcomingClasses ?? 0,
      detail: `${summary.totalClasses ?? 0} total classes`,
      icon: CalendarDays,
      tone: 'sage',
      to: '/instructor/schedule',
    },
    {
      label: 'Students Taught',
      value: loading ? '…' : summary.totalStudents ?? kpis.totalStudents ?? 0,
      detail: `${summary.completedClasses ?? 0} completed sessions`,
      icon: Users,
      tone: 'teal',
      to: '/instructor/students',
    },
    {
      label: 'Attendance Rate',
      value: loading ? '…' : kpis.attendanceRate || '0%',
      detail: `${kpis.classesTaught ?? 0} taught this month`,
      icon: CheckCircle2,
      tone: 'sage',
      to: '/instructor/attendance',
    },
    {
      label: 'Average Rating',
      value: loading ? '…' : summary.averageRating ?? kpis.averageRating ?? '0.0',
      detail: `${kpis.ratingCount ?? 0} student reviews`,
      icon: Star,
      tone: 'amber',
      to: '/instructor/reviews',
    },
    {
      label: 'Monthly Earnings',
      value: loading
        ? '…'
        : formatCurrencyInr(summary.monthlyEarnings ?? kpis.estimatedEarnings ?? 0),
      detail: `${kpis.revenueSharePercent ?? 50}% revenue share`,
      icon: Wallet,
      tone: 'teal',
      to: '/instructor/earnings',
    },
  ]

  const spotlightFill = spotlightSession
    ? Math.min(
        100,
        Math.round(
          ((spotlightSession.bookedCount || 0) /
            Math.max(1, spotlightSession.capacity || 1)) *
            100,
        ),
      )
    : 0

  return (
    <Page
      eyebrow="TEACHING WORKSPACE"
      title={`Welcome back, ${firstName}.`}
      description="Guide your classes, track student presence, and prepare for today's live studio sessions."
      icon={LayoutDashboard}
      actions={
        <>
          <Link
            to="/instructor/live"
            className="inline-flex items-center gap-2 rounded-[14px] border border-border-subtle bg-surface hover:bg-elevated px-4 py-2.5 text-sm font-semibold text-text transition-colors"
          >
            <Video size={16} className="text-primary" />
            Live Studio
          </Link>
          <Link
            to="/instructor/schedule"
            className="inline-flex items-center gap-2 rounded-[14px] bg-primary hover:bg-primary-hover px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors shadow-2xs"
          >
            <Plus size={16} />
            Schedule Session
          </Link>
        </>
      }
    >
      {/* Hero Spotlight & Studio Snapshot (Student Dashboard inspired 5-col split) */}
      <section className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Dark Sage Spotlight Hero Card */}
        <div className="xl:col-span-3 relative overflow-hidden rounded-[22px] bg-[#344C3B] text-white p-6 sm:p-8 min-h-[260px] flex flex-col justify-between shadow-sm">
          <div className="absolute -right-12 -top-16 w-72 h-72 rounded-full bg-white/5 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 -bottom-20 w-56 h-56 rounded-full bg-[#C5D9C1]/10 blur-2xl pointer-events-none" />

          <div className="relative space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.22em] text-[#C5D9C1] uppercase">
                {spotlightSession?.status === 'LIVE' ? (
                  <>
                    <Radio size={13} className="text-rose-300 animate-pulse" />
                    LIVE SESSION RIGHT NOW
                  </>
                ) : todaySessions.length ? (
                  <>
                    <Sparkles size={13} />
                    TODAY&apos;S TEACHING SPOTLIGHT
                  </>
                ) : (
                  <>
                    <CalendarDays size={13} />
                    NEXT SCHEDULED SESSION
                  </>
                )}
              </span>

              {spotlightList.length > 1 && (
                <div className="flex items-center gap-1 bg-white/10 rounded-full p-1">
                  {spotlightList.slice(0, 4).map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedSpotlightIdx(idx)}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                        safeSpotlightIdx === idx
                          ? 'bg-white text-[#29352F]'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      #{idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {loading ? (
              <div className="space-y-3 pt-2">
                <div className="h-7 w-2/3 rounded-lg bg-white/15 animate-pulse" />
                <div className="h-4 w-1/2 rounded-lg bg-white/10 animate-pulse" />
              </div>
            ) : error ? (
              <div className="space-y-2 pt-2">
                <h2 className="font-heading text-2xl font-semibold">
                  Schedule overview unavailable
                </h2>
                <p className="text-sm text-white/75">{error}</p>
              </div>
            ) : spotlightSession ? (
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#E8F1E5]">
                    {spotlightSession.style}
                  </span>
                  {spotlightSession.level && (
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white/80">
                      {spotlightSession.level}
                    </span>
                  )}
                </div>

                <h2 className="font-heading text-2xl sm:text-3xl font-semibold">
                  {spotlightSession.title}
                </h2>

                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/80">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} />
                    {formatDateTime(spotlightSession.startsAt)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users size={14} />
                    {spotlightSession.bookedCount || 0} / {spotlightSession.capacity || 0} students booked
                  </span>
                </p>

                <div className="mt-4 max-w-sm">
                  <div className="flex justify-between text-[11px] text-white/75 mb-1">
                    <span>Class fill</span>
                    <span>{spotlightFill}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-2 rounded-full bg-[#C5D9C1] transition-all duration-300"
                      style={{ width: `${spotlightFill}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-semibold mt-2">
                  Your teaching mat is ready.
                </h2>
                <p className="text-sm text-white/75 mt-2 max-w-md">
                  You have no upcoming sessions in the next 7 days. Schedule a class session or update your weekly availability.
                </p>
              </div>
            )}
          </div>

          <div className="relative mt-7 flex flex-wrap items-center gap-3">
            {spotlightSession ? (
              <>
                <Link
                  to={`/instructor/live/${spotlightSession.id}`}
                  className="inline-flex items-center gap-2 rounded-[14px] bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#29352F] hover:bg-[#FAF6ED] transition-colors"
                >
                  <Video size={15} />
                  Open Live Room
                </Link>
                <Link
                  to={`/instructor/attendance/${spotlightSession.id}`}
                  className="inline-flex items-center gap-2 rounded-[14px] border border-white/25 bg-white/10 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  <ClipboardCheck size={15} />
                  Take Attendance
                </Link>
              </>
            ) : (
              <Link
                to="/instructor/schedule"
                className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:underline"
              >
                Schedule your next class
                <ArrowRight size={17} />
              </Link>
            )}
          </div>
        </div>

        {/* Right Studio Snapshot & Action Items Card */}
        <div className="xl:col-span-2 bg-surface rounded-[22px] border border-border p-6 flex flex-col justify-between shadow-sm dark:shadow-none">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold tracking-[0.2em] text-primary uppercase">
                STUDIO SNAPSHOT
              </p>
              <span className="w-9 h-9 rounded-xl bg-primary-tint text-primary flex items-center justify-center">
                <Activity size={18} />
              </span>
            </div>

            <div className="mt-4 flex items-baseline justify-between gap-2">
              <div>
                <p className="font-heading text-3xl font-semibold text-text">
                  {loading ? '…' : kpis.classesTaught ?? 0}
                </p>
                <p className="text-xs text-muted mt-0.5">Sessions completed this month</p>
              </div>
              {!loading && kpis.classesTaughtChange && (
                <span className="rounded-full bg-primary-tint px-2.5 py-1 text-[11px] font-semibold text-primary">
                  {kpis.classesTaughtChange}
                </span>
              )}
            </div>

            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-border-hairline bg-elevated/60 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-xs font-medium text-text">
                  <ClipboardCheck size={15} className="text-amber" />
                  Attendance disputes
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    (actionItems.pendingDisputes || 0) > 0
                      ? 'bg-amber-tint text-amber'
                      : 'bg-surface text-muted'
                  }`}
                >
                  {actionItems.pendingDisputes ?? 0}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border-hairline bg-elevated/60 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-xs font-medium text-text">
                  <CalendarClock size={15} className="text-teal" />
                  Substitute requests
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                    (actionItems.pendingSubstitutes || 0) > 0
                      ? 'bg-teal-tint text-teal'
                      : 'bg-surface text-muted'
                  }`}
                >
                  {actionItems.pendingSubstitutes ?? 0}
                </span>
              </div>
            </div>
          </div>

          <Link
            to="/instructor/earnings"
            className="mt-6 flex items-center justify-center gap-2 w-full py-3 rounded-[14px] bg-primary-tint text-primary font-semibold text-sm hover:opacity-90 transition-opacity"
          >
            {totalAlerts > 0 ? 'Review Studio Earnings' : 'View Earnings & Payouts'}
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Teaching Metrics Strip (5-col like Student Dashboard) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-lg font-semibold text-text">
            Your Teaching Overview
          </h2>
          <span className="text-xs text-muted">Live studio summary</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4 sm:gap-5">
          {kpiCards.map((card) => (
            <Metric key={card.label} {...card} />
          ))}
        </div>
      </section>

      {/* 7-Day Upcoming Schedule + Recent Student Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel
          title="Next 7 Days Schedule"
          description="Upcoming classes with live enrollment progress."
          icon={CalendarDays}
          actions={
            <Link
              to="/instructor/schedule"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Full schedule <ArrowRight size={14} />
            </Link>
          }
        >
          <DataState
            loading={loading}
            error={error}
            empty={!upcomingWeek.length}
            emptyTitle="No upcoming classes this week"
            emptyDescription="Schedule a class session to see enrollment progress and live room shortcuts."
            emptyAction={
              <Link
                to="/instructor/schedule"
                className="inline-flex items-center gap-1.5 rounded-[14px] bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
              >
                <Plus size={14} /> Schedule Session
              </Link>
            }
            onRetry={reload}
          />
          {!loading && !error && upcomingWeek.length > 0 && (
            <div className="space-y-3">
              {upcomingWeek.slice(0, 5).map((session) => (
                <div
                  key={session.id}
                  className="rounded-2xl border border-border-hairline bg-canvas/50 p-4 hover:border-primary/40 transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-primary-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                          {session.style}
                        </span>
                        <span className="text-xs text-muted">
                          {formatDateTime(session.startsAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 font-semibold text-sm text-text">{session.title}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={`/instructor/live/${session.id}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-semibold text-text hover:bg-elevated"
                        title="Open live room"
                      >
                        <Video size={13} className="text-primary" />
                        Live
                      </Link>
                      <Link
                        to={`/instructor/attendance/${session.id}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-primary-tint px-2.5 py-1.5 text-xs font-semibold text-primary hover:opacity-90"
                        title="Take attendance"
                      >
                        <ClipboardCheck size={13} />
                        Roster
                      </Link>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-muted mb-1">
                      <span>
                        {session.bookedCount} / {session.capacity} spots filled
                      </span>
                      <span className="font-semibold text-text">{session.fillPercentage}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-elevated overflow-hidden">
                      <div
                        className="h-1.5 rounded-full bg-primary transition-all"
                        style={{ width: `${Math.min(100, session.fillPercentage || 0)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Recent Student Reviews"
          description="Feedback shared by students after your sessions."
          icon={Star}
          actions={
            <Link
              to="/instructor/reviews"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              All reviews <ArrowRight size={14} />
            </Link>
          }
        >
          <DataState
            loading={loading}
            error={error}
            empty={!recentReviews.length}
            emptyTitle="No student reviews yet"
            emptyDescription="Verified student feedback appears here after completed classes."
            onRetry={reload}
          />
          {!loading && !error && recentReviews.length > 0 && (
            <div className="space-y-3">
              {recentReviews.map((review) => (
                <article
                  key={review.id}
                  className="rounded-2xl border border-border-hairline bg-canvas/50 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-tint text-amber font-bold text-xs flex items-center justify-center shrink-0">
                        {review.studentName?.[0]?.toUpperCase() || 'S'}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-text">{review.studentName}</p>
                        <p className="text-[11px] text-muted">{review.className}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 text-amber">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          size={13}
                          className={
                            idx < (review.rating || 0)
                              ? 'fill-current'
                              : 'text-border-subtle'
                          }
                        />
                      ))}
                    </div>
                  </div>

                  <p className="text-sm text-muted leading-relaxed">
                    {review.comment || 'No written comment.'}
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-text-subtle">
                      {formatDateTime(review.createdAt)}
                    </span>
                    {review.hasReply && <StatusBadge status="COMPLETED" label="Replied" />}
                  </div>
                </article>
              ))}
            </div>
          )}
        </Panel>
      </section>

      {/* Quick Actions Grid (Student Dashboard inspired 4-col interactive cards) */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-semibold text-text">Quick Actions</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
          {[
            {
              title: 'Schedule Session',
              description: 'Publish a new class time for students to book.',
              icon: CalendarDays,
              to: '/instructor/schedule',
              tone: 'bg-primary-tint text-primary',
            },
            {
              title: 'Manage Classes',
              description: 'Create new yoga styles or update your series.',
              icon: BookOpen,
              to: '/instructor/classes',
              tone: 'bg-teal-tint text-teal',
            },
            {
              title: 'Mark Attendance',
              description: 'Review student rosters and log presence.',
              icon: ClipboardCheck,
              to: '/instructor/attendance',
              tone: 'bg-amber-tint text-amber',
            },
            {
              title: 'Set Availability',
              description: 'Define weekly teaching hours and time slots.',
              icon: CalendarClock,
              to: '/instructor/availability',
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
