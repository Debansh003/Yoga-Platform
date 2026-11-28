import prisma from '../config/prisma.js'

export async function getMyBookings(req, res) {
  try {
    const statusParam = req.query.status
    const limit = req.query.limit ? Number.parseInt(req.query.limit, 10) : undefined
    const now = new Date()
    const whereClause = { userId: req.dbUser.id }

    if (statusParam && !['upcoming', 'past', 'cancelled', 'waitlisted'].includes(statusParam)) {
      return res.status(400).json({ error: 'Invalid booking status filter.' })
    }
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > 100)) {
      return res.status(400).json({ error: 'limit must be an integer between 1 and 100.' })
    }

    if (statusParam === 'upcoming') {
      whereClause.status = 'BOOKED'
      whereClause.session = { endsAt: { gte: now } }
    } else if (statusParam === 'past') {
      whereClause.OR = [
        { status: { in: ['COMPLETED', 'NO_SHOW'] } },
        { status: 'BOOKED', session: { endsAt: { lt: now } } },
      ]
    } else if (statusParam === 'cancelled') {
      whereClause.status = 'CANCELLED'
    }

    const bookings = statusParam === 'waitlisted' ? [] : await prisma.booking.findMany({
      where: whereClause,
      include: {
        session: {
          include: {
            class: {
              include: { instructor: { include: { user: true } } },
            },
          },
        },
      },
      orderBy: { session: { startsAt: statusParam === 'upcoming' ? 'asc' : 'desc' } },
      ...(limit ? { take: limit } : {}),
    })

    const formatted = bookings.map((booking) => ({
      id: booking.id,
      bookingNumber: `BK-${booking.id.slice(-6).toUpperCase()}`,
      status: booking.status,
      bucket: booking.status === 'CANCELLED'
        ? 'cancelled'
        : booking.status === 'COMPLETED' || booking.status === 'NO_SHOW' || booking.session.endsAt < now
          ? 'past'
          : 'upcoming',
      sessionId: booking.sessionId,
      classTitle: booking.session.class.title,
      style: booking.session.class.style,
      level: booking.session.class.level,
      durationMin: booking.session.class.durationMin,
      startsAt: booking.session.startsAt.toISOString(),
      endsAt: booking.session.endsAt.toISOString(),
      videoRoomUrl: booking.session.videoRoomUrl,
      instructor: {
        name: booking.session.class.instructor.user.name,
        avatarUrl: booking.session.class.instructor.user.image,
        rating: Number(booking.session.class.instructor.ratingAvg),
      },
      thumbnailUrl: booking.session.class.thumbnailUrl,
      creditDeducted: booking.creditUsed ? 1 : 0,
    }))

    let waitlist = []
    if (!statusParam || statusParam === 'waitlisted') {
      const entries = await prisma.waitlistEntry.findMany({
        where: { userId: req.dbUser.id },
        include: {
          session: {
            include: {
              class: {
                include: { instructor: { include: { user: true } } },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      })

      waitlist = entries.map((entry) => ({
        id: entry.id,
        sessionId: entry.sessionId,
        position: entry.position,
        spotOpened: Boolean(entry.promotedAt),
        classTitle: entry.session.class.title,
        style: entry.session.class.style,
        level: entry.session.class.level,
        startsAt: entry.session.startsAt.toISOString(),
        endsAt: entry.session.endsAt.toISOString(),
        instructor: { name: entry.session.class.instructor.user.name },
      }))
    }

    return res.status(200).json({ bookings: formatted, waitlist, totalUpcoming: bookings.length })
  } catch (error) {
    console.error('GET /api/me/bookings error:', error)
    return res.status(500).json({ error: 'Unable to load bookings.' })
  }
}
