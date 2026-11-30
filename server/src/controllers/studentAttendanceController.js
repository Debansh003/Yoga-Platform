import prisma from '../config/prisma.js'

const VALID_STATUSES = ['ATTENDED', 'LATE', 'MISSED', 'EXCUSED']
const ACTIVE_BOOKING_STATUSES = ['BOOKED', 'COMPLETED']

function parseDateBoundary(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export async function getMyAttendance(req, res, database = prisma) {
  try {
    const start = parseDateBoundary(req.query.start)
    const end = parseDateBoundary(req.query.end)
    if (!start || !end || start >= end) {
      return res.status(400).json({ error: 'Valid start and end date boundaries are required.' })
    }

    const attendances = await database.attendance.findMany({
      where: {
        userId: req.dbUser.id,
        status: { in: VALID_STATUSES },
        session: { startsAt: { gte: start, lt: end }, status: { not: 'CANCELLED' } },
        booking: { is: { status: { in: ACTIVE_BOOKING_STATUSES } } },
      },
      select: {
        id: true,
        status: true,
        minutesAttended: true,
        session: {
          select: {
            startsAt: true,
            class: {
              select: {
                title: true,
                style: true,
                instructor: { select: { user: { select: { name: true } } } },
              },
            },
          },
        },
      },
      orderBy: { session: { startsAt: 'desc' } },
    })

    return res.status(200).json({
      records: attendances.map((attendance) => ({
        id: attendance.id,
        date: attendance.session.startsAt.toISOString(),
        classTitle: attendance.session.class.title,
        instructorName: attendance.session.class.instructor.user.name,
        style: attendance.session.class.style,
        minutes: attendance.minutesAttended,
        status: attendance.status,
      })),
    })
  } catch (error) {
    console.error('[StudentAttendance] Request failed:', {
      endpoint: 'GET /api/me/attendance',
      name: error?.name,
      message: error?.message,
      code: error?.code,
      meta: error?.meta,
      stack: error?.stack,
    })
    return res.status(500).json({ error: 'Unable to load attendance records.' })
  }
}
