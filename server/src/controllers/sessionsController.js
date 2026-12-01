import prisma from '../config/prisma.js'

const CLASS_STYLES = new Set([
  'HATHA',
  'VINYASA',
  'YIN',
  'ASHTANGA',
  'POWER',
  'PRENATAL',
  'MEDITATION',
  'BREATHWORK',
])

const CLASS_LEVELS = new Set([
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'ALL_LEVELS',
])

/**
 * GET /api/sessions
 * Public session discovery. If optional authentication middleware has set
 * req.dbUser, the response also includes the caller's booking/waitlist state.
 */
export async function getSessions(req, res) {
  try {
    const { style, level, duration, openOnly, from: fromParam, to: toParam } = req.query
    const userId = req.dbUser?.id ?? null

    if (style && !CLASS_STYLES.has(String(style))) {
      return res.status(400).json({ error: 'Invalid class style.' })
    }

    if (level && !CLASS_LEVELS.has(String(level))) {
      return res.status(400).json({ error: 'Invalid class level.' })
    }

    if (duration && !['short', 'medium', 'long'].includes(String(duration))) {
      return res.status(400).json({ error: 'Invalid duration filter.' })
    }

    const now = new Date()
    const from = fromParam ? new Date(String(fromParam)) : new Date(now.getTime() - 2 * 60 * 60 * 1000)
    const to = toParam ? new Date(String(toParam)) : new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
      return res.status(400).json({ error: 'Invalid date range.' })
    }

    const classFilter = {}
    if (style) classFilter.style = String(style)
    if (level) classFilter.level = String(level)

    if (duration === 'short') {
      classFilter.durationMin = { lt: 30 }
    } else if (duration === 'medium') {
      classFilter.durationMin = { gte: 30, lte: 60 }
    } else if (duration === 'long') {
      classFilter.durationMin = { gt: 60 }
    }

    const sessions = await prisma.classSession.findMany({
      where: {
        startsAt: { gte: from, lte: to },
        status: { in: ['SCHEDULED', 'LIVE'] },
        class: { ...classFilter, isActive: true, instructor: { isActive: true, approvalStatus: 'APPROVED' } },
      },
      include: {
        class: {
          include: {
            instructor: {
              include: {
                user: {
                  select: { name: true, image: true },
                },
              },
            },
          },
        },
        bookings: userId
          ? { where: { userId, status: 'BOOKED' }, select: { id: true } }
          : false,
        waitlist: userId
          ? { where: { userId }, select: { id: true, position: true } }
          : false,
      },
      orderBy: { startsAt: 'asc' },
    })

    const formatted = sessions
      .map((session) => {
        const spotsRemaining = Math.max(0, session.capacity - session.bookedCount)
        const isFull = spotsRemaining === 0
        const isFewSpots = !isFull && spotsRemaining <= Math.ceil(session.capacity * 0.2)
        const isBooked = Boolean(session.bookings?.length)
        const isWaitlisted = Boolean(session.waitlist?.length)

        return {
          id: session.id,
          status: session.status,
          classId: session.classId,
          title: session.class.title,
          description: session.class.description,
          style: session.class.style,
          level: session.class.level,
          durationMin: session.class.durationMin,
          startsAt: session.startsAt.toISOString(),
          endsAt: session.endsAt.toISOString(),
          capacity: session.capacity,
          bookedCount: session.bookedCount,
          spotsRemaining,
          spotsStatus: isFull ? 'FULL' : isFewSpots ? 'FEW_SPOTS' : 'OPEN',
          thumbnailUrl: session.class.thumbnailUrl,
          benefits: session.class.benefits,
          propsNeeded: session.class.propsNeeded,
          instructor: {
            name: session.class.instructor.user.name,
            avatarUrl: session.class.instructor.user.image,
            rating: Number(session.class.instructor.ratingAvg),
            bio: session.class.instructor.bio,
          },
          userState: isBooked ? 'BOOKED' : isWaitlisted ? 'WAITLISTED' : null,
          waitlistPosition: isWaitlisted ? session.waitlist[0].position : null,
          bookingId: isBooked ? session.bookings[0].id : null,
        }
      })
      .filter((session) => (openOnly === 'true' ? session.spotsRemaining > 0 : true))

    return res.status(200).json({ sessions: formatted })
  } catch (error) {
    console.error('Get sessions error:', error)
    return res.status(500).json({ error: 'Unable to load sessions.' })
  }
}

export async function getSessionDetail(req, res, database = prisma) {
  try {
    const dbUser = req.dbUser
    if (!dbUser?.id) {
      return res.status(401).json({ error: 'Authentication required.' })
    }
    const session = await database.classSession.findUnique({
      where: { id: req.params.id },
      include: {
        class: {
          include: {
            instructor: {
              include: { user: { select: { name: true, image: true } } },
            },
          },
        },
      },
    })
    if (!session) return res.status(404).json({ error: 'Session not found.' })
    let authorized = false
    if (dbUser.role === 'ADMIN') {
      authorized = true
    } else if (dbUser.role === 'INSTRUCTOR') {
      authorized = Boolean(
        session.class.instructor.userId === dbUser.id ||
        session.substituteInstructorId &&
        (await prisma.instructorProfile.findUnique({ where: { userId: dbUser.id }, select: { id: true } }))?.id === session.substituteInstructorId
      )
    } else if (dbUser.role === 'STUDENT') {
      authorized = Boolean(await database.booking.findFirst({
        where: {
          sessionId: session.id,
          userId: dbUser.id,
          status: { in: ['BOOKED', 'COMPLETED'] },
        },
        select: { id: true },
      }))
    }
    if (!authorized) return res.status(403).json({ error: 'You are not authorized to access this session.' })
    return res.status(200).json({
      session: {
        id: session.id,
        title: session.class.title,
        description: session.class.description,
        startsAt: session.startsAt.toISOString(),
        endsAt: session.endsAt.toISOString(),
        startTime: session.startsAt.toISOString(),
        status: session.status,
        capacity: session.capacity,
        bookedCount: session.bookedCount,
        videoRoomUrl: null,
        instructor: {
          name: session.class.instructor.user.name,
          avatarUrl: session.class.instructor.user.image,
        },
      },
    })
  } catch (error) {
    console.error('Get session detail error:', error)
    return res.status(500).json({ error: 'Unable to load session details.' })
  }
}
