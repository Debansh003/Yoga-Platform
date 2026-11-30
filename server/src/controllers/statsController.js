import prisma from '../config/prisma.js'

const ATTENDED_STATUSES = new Set(['ATTENDED', 'LATE'])
const ELIGIBLE_BOOKING_STATUSES = new Set(['BOOKED', 'COMPLETED'])

function dateKey(date, timeZone) {
  let formatter
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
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

function addDays(date, days) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

function streakLengthEndingAt(dayKeys, endDay) {
  const days = new Set(dayKeys)
  let length = 0
  let day = endDay
  while (days.has(day)) {
    length += 1
    day = addDays(day, -1)
  }
  return length
}

export async function getMyStats(req, res, database = prisma) {
  try {
    const userId = req.dbUser?.id

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    const records = await database.attendance.findMany({
      where: { userId },
      select: {
        status: true,
        minutesAttended: true,
        session: { select: { startsAt: true, status: true } },
        booking: { select: { status: true } },
      },
    })
    const validRecords = records.filter((record) =>
      ELIGIBLE_BOOKING_STATUSES.has(record.booking.status) && record.session.status !== 'CANCELLED'
    )
    const attended = validRecords.filter((record) => ATTENDED_STATUSES.has(record.status))
    const timeZone = req.dbUser.timezone || 'Asia/Kolkata'
    const today = dateKey(new Date(), timeZone)
    const todayMonth = today.slice(0, 7)
    const [year, month] = todayMonth.split('-').map(Number)
    const previousMonthDate = new Date(Date.UTC(year, month - 2, 1))
    const previousMonth = `${previousMonthDate.getUTCFullYear()}-${String(previousMonthDate.getUTCMonth() + 1).padStart(2, '0')}`
    const attendedDays = [...new Set(attended.map((record) => dateKey(record.session.startsAt, timeZone)))].sort()
    const currentStreak = streakLengthEndingAt(attendedDays, today) || streakLengthEndingAt(attendedDays, addDays(today, -1))
    let longestStreak = 0
    let runningStreak = 0
    let priorDay = null
    for (const day of attendedDays) {
      runningStreak = priorDay && addDays(priorDay, 1) === day ? runningStreak + 1 : 1
      longestStreak = Math.max(longestStreak, runningStreak)
      priorDay = day
    }
    const totalMinutes = attended.reduce((total, record) => {
      const minutes = Number(record.minutesAttended)
      return total + (Number.isFinite(minutes) && minutes > 0 ? minutes : 0)
    }, 0)
    const classesThisMonth = attended.filter((record) => dateKey(record.session.startsAt, timeZone).slice(0, 7) === todayMonth).length
    const classesLastMonth = attended.filter((record) => dateKey(record.session.startsAt, timeZone).slice(0, 7) === previousMonth).length
    const monthDifference = classesThisMonth - classesLastMonth

    return res.status(200).json({
      currentStreak,
      longestStreak,
      totalClasses: attended.length,
      totalMinutes,
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      attendanceRate: validRecords.length
        ? Math.round((attended.length / validRecords.length) * 100)
        : null,
      classesThisMonth,
      monthChange: validRecords.length
        ? `${monthDifference >= 0 ? '+' : ''}${monthDifference} vs last mo`
        : null,
      isPositiveChange: validRecords.length ? monthDifference >= 0 : null,
    })
  } catch (error) {
    console.error('GET /api/me/stats error:', error)
    return res.status(500).json({ error: 'Unable to load statistics.' })
  }
}
