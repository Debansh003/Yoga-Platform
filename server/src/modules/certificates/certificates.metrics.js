export const ATTENDED_STATUSES = new Set(['ATTENDED', 'LATE'])
export const ELIGIBLE_BOOKING_STATUSES = new Set(['BOOKED', 'COMPLETED'])

export function formatDateKeyInTimeZone(date, timeZone = 'Asia/Kolkata') {
  let formatter
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
  } catch {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
  }
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

function addDaysUtc(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

function streakLengthEndingAt(dayKeys, endDay) {
  const days = new Set(dayKeys)
  let length = 0
  let day = endDay
  while (days.has(day)) {
    length += 1
    day = addDaysUtc(day, -1)
  }
  return length
}

/**
 * Computes distinct classes attended, accumulated minutes/hours, and streaks from attendance rows.
 */
export function computeMetricsFromRecords(records, timeZone = 'Asia/Kolkata', referenceDate = new Date()) {
  const distinctBySession = new Map()

  for (const record of records || []) {
    if (!ATTENDED_STATUSES.has(record?.status)) continue
    if (record?.booking && !ELIGIBLE_BOOKING_STATUSES.has(record.booking.status)) continue
    if (record?.session?.status !== 'COMPLETED') continue

    const sessionKey = record.sessionId || record.bookingId || record.id
    if (!sessionKey) continue
    const existing = distinctBySession.get(sessionKey)
    const minutes = Number(record.minutesAttended)
    const cleanMinutes = Number.isFinite(minutes) && minutes > 0 ? minutes : 0

    if (!existing || cleanMinutes > existing.minutes) {
      distinctBySession.set(sessionKey, {
        minutes: cleanMinutes,
        startsAt: record.session?.startsAt ? new Date(record.session.startsAt) : null,
      })
    }
  }

  const sessions = [...distinctBySession.values()]
  const totalMinutes = sessions.reduce((sum, item) => sum + item.minutes, 0)
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10
  const completedHours = Math.floor(totalMinutes / 60)

  const attendedDays = [
    ...new Set(
      sessions
        .filter((item) => item.startsAt && !Number.isNaN(item.startsAt.getTime()))
        .map((item) => formatDateKeyInTimeZone(item.startsAt, timeZone)),
    ),
  ].sort()

  const today = formatDateKeyInTimeZone(referenceDate, timeZone)
  const currentStreak =
    streakLengthEndingAt(attendedDays, today) ||
    streakLengthEndingAt(attendedDays, addDaysUtc(today, -1))

  let longestStreak = 0
  let running = 0
  let prevDay = null
  for (const day of attendedDays) {
    running = prevDay && addDaysUtc(prevDay, 1) === day ? running + 1 : 1
    longestStreak = Math.max(longestStreak, running)
    prevDay = day
  }

  return {
    classes: sessions.length,
    totalMinutes,
    totalHours,
    completedHours,
    currentStreak,
    longestStreak,
  }
}

export async function getUserPracticeMetrics(db, userId, timeZone = 'Asia/Kolkata', referenceDate = new Date()) {
  const records = await db.attendance.findMany({
    where: {
      userId,
      status: { in: ['ATTENDED', 'LATE'] },
      session: { status: 'COMPLETED' },
      booking: { status: { in: ['BOOKED', 'COMPLETED'] } },
    },
    select: {
      id: true,
      sessionId: true,
      bookingId: true,
      status: true,
      minutesAttended: true,
      session: { select: { startsAt: true, status: true } },
      booking: { select: { status: true } },
    },
  })

  return computeMetricsFromRecords(records, timeZone, referenceDate)
}

export function getMetricValueForMilestone(metrics, milestoneType) {
  switch (milestoneType) {
    case 'CLASS_COUNT':
      return metrics.classes
    case 'TOTAL_HOURS':
      return metrics.completedHours
    case 'STREAK_DAYS':
      return metrics.currentStreak
    default:
      return 0
  }
}
