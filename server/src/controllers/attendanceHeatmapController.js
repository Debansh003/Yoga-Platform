import prisma from '../config/prisma.js'

function parseDateBoundary(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export async function getAttendanceHeatmap(req, res, database = prisma) {
  try {
    const weeks = Number.parseInt(req.query.weeks || '12', 10)
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > 104) {
      return res.status(400).json({ error: 'Weeks must be between 1 and 104.' })
    }

    const hasRange = Boolean(req.query.start || req.query.end)
    const requestedStart = req.query.start ? parseDateBoundary(req.query.start) : null
    const requestedEnd = req.query.end ? parseDateBoundary(req.query.end) : null
    if (hasRange && (!requestedStart || !requestedEnd || requestedStart >= requestedEnd)) {
      return res.status(400).json({ error: 'Valid start and end date boundaries are required.' })
    }

    const endDate = requestedEnd || new Date()
    const startDate = requestedStart || new Date(endDate.getTime() - weeks * 7 * 24 * 60 * 60 * 1000)
    const dayFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: req.dbUser.timezone || 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    const attendances = await database.attendance.findMany({
      where: {
        userId: req.dbUser.id,
        status: { in: ['ATTENDED', 'LATE'] },
        session: {
          startsAt: { gte: startDate, lt: endDate },
          status: { not: 'CANCELLED' },
        },
        booking: { is: { status: { in: ['BOOKED', 'COMPLETED'] } } },
      },
      select: {
        minutesAttended: true,
        session: {
          select: { startsAt: true, class: { select: { title: true } } },
        },
      },
      orderBy: { session: { startsAt: 'asc' } },
    })

    const days = {}
    for (const attendance of attendances) {
      const day = dayFormatter.format(attendance.session.startsAt)
      if (!days[day]) days[day] = { count: 0, minutes: 0, classes: [] }
      days[day].count += 1
      days[day].minutes += attendance.minutesAttended || 0
      days[day].classes.push(attendance.session.class.title)
    }

    return res.status(200).json({
      weeks,
      start: startDate.toISOString(),
      end: endDate.toISOString(),
      days,
      totalClassesInPeriod: attendances.length,
    })
  } catch (error) {
    console.error('[AttendanceHeatmap] Request failed:', {
      endpoint: 'GET /api/me/attendance/heatmap',
      name: error?.name,
      message: error?.message,
      code: error?.code,
      meta: error?.meta,
      stack: error?.stack,
    })
    return res.status(500).json({ error: 'Unable to load attendance heatmap.' })
  }
}
