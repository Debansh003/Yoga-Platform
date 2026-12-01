import { z } from 'zod'
import prisma from '../config/prisma.js'

const createSessionSchema = z.object({
  classId: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  capacity: z.number().min(1).max(500),
  notes: z.string().optional(),
})

export async function getInstructorSessionDetail(req, res) {
  try {
    const instructorId = await getApprovedInstructorId(req.dbUser)
    if (!instructorId) return res.status(403).json({ error: 'Instructor profile not found or pending' })
    const session = await prisma.classSession.findFirst({
      where: {
        id: req.params.id,
        OR: [
          { class: { instructorId } },
          { substituteInstructorId: instructorId },
        ],
      },
      include: {
        class: {
          include: {
            instructor: { include: { user: { select: { name: true, image: true } } } },
          },
        },
        _count: { select: { bookings: true } },
      },
    })
    if (!session) return res.status(404).json({ error: 'Session not found or not owned by you' })
    return res.status(200).json({
      session: {
        id: session.id,
        title: session.class.title,
        description: session.class.description,
        style: session.class.style,
        level: session.class.level,
        startsAt: session.startsAt.toISOString(),
        endsAt: session.endsAt.toISOString(),
        startTime: session.startsAt.toISOString(),
        status: session.status,
        capacity: session.capacity,
        bookedCount: session.bookedCount || session._count.bookings,
        videoRoomName: null,
        videoRoomUrl: session.videoRoomUrl,
        instructor: {
          name: session.class.instructor.user.name,
          avatarUrl: session.class.instructor.user.image,
        },
      },
    })
  } catch (error) {
    console.error('GET instructor session detail error:', error)
    return res.status(500).json({ error: 'Failed to load session details' })
  }
}

/**
 * Express migration of GET /api/instructor/sessions.
 * Requires authenticateSupabaseUser + requireRole('INSTRUCTOR', 'ADMIN')
 * before this controller so req.dbUser is populated.
 */
export async function getInstructorSessions(req, res) {
  try {
    const instructorId = await getApprovedInstructorId(req.dbUser)
    if (!instructorId) {
      return res.status(403).json({ error: 'Instructor profile not found or pending' })
    }

    const { start, end, status } = req.query
    const where = {
      OR: [
        { class: { instructorId } },
        { substituteInstructorId: instructorId },
      ],
    }

    if (start && end) {
      const startDate = new Date(start)
      const endDate = new Date(end)
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        return res.status(400).json({ error: 'Invalid start or end date.' })
      }
      where.startsAt = { gte: startDate, lte: endDate }
    }

    if (status) where.status = status

    const sessions = await prisma.classSession.findMany({
      where,
      include: {
        class: {
          select: {
            id: true,
            title: true,
            style: true,
            level: true,
            durationMin: true,
          },
        },
        _count: { select: { bookings: true, waitlist: true } },
      },
      orderBy: { startsAt: 'asc' },
    })

    return res.status(200).json({
      sessions: sessions.map((session) => ({
        id: session.id,
        classId: session.classId,
        title: session.class.title,
        style: session.class.style,
        level: session.class.level,
        startsAt: session.startsAt.toISOString(),
        endsAt: session.endsAt.toISOString(),
        capacity: session.capacity,
        bookedCount: session.bookedCount || session._count.bookings,
        waitlistCount: session._count.waitlist,
        status: session.status,
        notes: session.notes,
      })),
    })
  } catch (error) {
    if (error.message === 'INSTRUCTOR_ROLE_REQUIRED') {
      return res.status(403).json({ error: 'Forbidden: Instructor role required' })
    }
    if (error.message === 'INSTRUCTOR_PROFILE_UNAVAILABLE') {
      return res.status(403).json({ error: 'Instructor profile not found or pending' })
    }
    if (error.message === 'INSTRUCTOR_PROFILE_NOT_APPROVED') {
      return res.status(403).json({ error: 'Instructor account is not approved or active' })
    }
    console.error('Error in GET /api/instructor/sessions:', error)
    return res.status(500).json({ error: 'Failed to fetch sessions' })
  }
}

/**
 * Express migration of POST /api/instructor/sessions.
 * The authenticated instructor may only schedule sessions for their own class.
 */
export async function createInstructorSession(req, res) {
  try {
    const instructorId = await getApprovedInstructorId(req.dbUser)
    if (!instructorId) {
      return res.status(403).json({ error: 'Instructor profile not found or pending' })
    }

    const validated = createSessionSchema.parse(req.body)

    const yogaClass = await prisma.yogaClass.findFirst({
      where: {
        id: validated.classId,
        instructorId,
        isActive: true,
      },
    })

    if (!yogaClass) {
      return res.status(404).json({ error: 'Active class not found or not owned by you' })
    }

    const startDate = new Date(validated.startsAt)
    const endDate = new Date(validated.endsAt)

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return res.status(400).json({ error: 'Invalid session start or end date.' })
    }
    if (endDate <= startDate) {
      return res.status(400).json({ error: 'End time must be after start time.' })
    }
    if (startDate <= new Date()) {
      return res.status(400).json({ error: 'Session start time must be in the future.' })
    }
    if (validated.capacity > yogaClass.capacity) {
      return res.status(400).json({ error: 'Session capacity cannot exceed class capacity.' })
    }

    const profile = await prisma.instructorProfile.findUnique({ where: { id: instructorId } })
    const timezone = profile?.timezone || yogaClass.timezone || 'Asia/Kolkata'
    const availability = await prisma.instructorAvailability.findMany({
      where: { instructorId },
    })

    function localParts(date) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(date)
      const value = (type) => parts.find((part) => part.type === type)?.value
      const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
      return {
        weekday: weekdayMap[value('weekday')],
        time: `${value('hour')}:${value('minute')}`,
        dateKey: new Intl.DateTimeFormat('en-CA', {
          timeZone: timezone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(date),
      }
    }

    const startLocal = localParts(startDate)
    const endLocal = localParts(endDate)
    if (startLocal.dateKey !== endLocal.dateKey) {
      return res.status(400).json({ error: 'Sessions crossing midnight are not supported.' })
    }
    if (availability.length) {
      const allowed = availability.some((slot) =>
        slot.weekday === startLocal.weekday &&
        startLocal.time >= slot.startTime &&
        endLocal.time <= slot.endTime
      )
      if (!allowed) {
        return res.status(400).json({ error: 'The session time is outside your configured availability.' })
      }
    }

    const overlapping = await prisma.classSession.findFirst({
      where: {
        OR: [
          { class: { instructorId } },
          { substituteInstructorId: instructorId },
        ],
        status: { not: 'CANCELLED' },
        AND: [
          { startsAt: { lt: endDate } },
          { endsAt: { gt: startDate } },
        ],
      },
    })

    if (overlapping) {
      return res.status(409).json({
        error: 'Conflict: You already have another session scheduled during this time window.',
      })
    }

    const session = await prisma.classSession.create({
      data: {
        classId: validated.classId,
        startsAt: startDate,
        endsAt: endDate,
        capacity: validated.capacity,
        notes: validated.notes,
      },
    })

    return res.status(201).json({ success: true, session })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: error.issues[0]?.message || 'Validation error',
      })
    }
    if (error.message === 'INSTRUCTOR_ROLE_REQUIRED') {
      return res.status(403).json({ error: 'Forbidden: Instructor role required' })
    }
    if (error.message === 'INSTRUCTOR_PROFILE_UNAVAILABLE') {
      return res.status(403).json({ error: 'Instructor profile not found or pending' })
    }
    if (error.message === 'INSTRUCTOR_PROFILE_NOT_APPROVED') {
      return res.status(403).json({ error: 'Instructor account is not approved or active' })
    }
    console.error('Error in POST /api/instructor/sessions:', error)
    return res.status(500).json({ error: 'Failed to schedule session' })
  }
}

async function getApprovedInstructorId(dbUser) {
  if (!dbUser?.id) {
    const error = new Error('INSTRUCTOR_PROFILE_UNAVAILABLE')
    throw error
  }

  if (dbUser.role !== 'INSTRUCTOR') {
    const error = new Error('INSTRUCTOR_ROLE_REQUIRED')
    throw error
  }

  let profile = await prisma.instructorProfile.findUnique({
    where: { userId: dbUser.id },
  })

  if (!profile) {
    const error = new Error('INSTRUCTOR_PROFILE_UNAVAILABLE')
    throw error
  }

  if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
    const error = new Error('INSTRUCTOR_PROFILE_NOT_APPROVED')
    throw error
  }

  return profile.id
}
