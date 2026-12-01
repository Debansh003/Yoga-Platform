import prisma from '../config/prisma.js'

function bookingError(message, statusCode = 400, code = undefined) {
  const error = new Error(message)
  error.statusCode = statusCode
  if (code) error.code = code
  return error
}

/**
 * POST /api/sessions/:id/book
 * Books a student using an active plan entitlement, or adds them to the waitlist.
 */
export async function bookSession(req, res, database = prisma) {
  const userId = req.dbUser?.id
  const sessionId = req.params.id

  if (!userId) return res.status(401).json({ error: 'Authentication required.' })
  if (!sessionId) return res.status(400).json({ error: 'Session ID is required.' })

  const isEmailUnverified =
    (req.authUser && !req.authUser.email_confirmed_at && !req.dbUser?.emailVerified) ||
    req.dbUser?.emailVerified === null
  if (isEmailUnverified) {
    return res.status(403).json({
      error: 'Please verify your email address before booking a class.',
      code: 'EMAIL_VERIFICATION_REQUIRED',
    })
  }

  try {
    const result = await database.$transaction(async (tx) => {
      const session = await tx.classSession.findUnique({
        where: { id: sessionId },
        include: {
          class: { include: { instructor: true } },
          bookings: { where: { userId }, select: { id: true, status: true } },
          waitlist: { where: { userId }, select: { id: true, position: true } },
        },
      })

      if (!session) throw bookingError('Session not found.', 404)
      if (!session.class.isActive || !session.class.instructor.isActive ||
          session.class.instructor.approvalStatus !== 'APPROVED') {
        throw bookingError('This class is not currently available for booking.', 409)
      }
      if (session.status !== 'SCHEDULED' || session.startsAt <= new Date()) {
        throw bookingError('This session is no longer open for booking.', 409)
      }
      if (session.bookings.some((booking) => booking.status === 'BOOKED')) {
        throw bookingError('You have already booked this session.', 409)
      }
      const cancelledBooking = session.bookings.find((booking) => booking.status === 'CANCELLED')

      const waitlistEntry = session.waitlist[0]
      if (session.bookedCount >= session.capacity) {
        if (waitlistEntry) {
          return { waitlisted: true, position: waitlistEntry.position, alreadyWaitlisted: true }
        }
        const latestPosition = await tx.waitlistEntry.aggregate({
          where: { sessionId },
          _max: { position: true },
        })
        const position = (latestPosition._max.position || 0) + 1
        const entry = await tx.waitlistEntry.create({ data: { sessionId, userId, position } })
        return { waitlisted: true, position: entry.position, alreadyWaitlisted: false }
      }

      const now = new Date()
      const subscription = await tx.subscription.findFirst({
        where: {
          userId,
          status: { in: ['ACTIVE', 'TRIALING'] },
          currentPeriodEnd: { gt: now },
        },
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
      })
      if (!subscription) {
        throw bookingError('An active membership or class-credit plan is required to book a session.', 402)
      }
      if (subscription.creditsRemaining !== null && subscription.creditsRemaining < 1) {
        throw bookingError('No class credits remain on your current plan.', 402)
      }
      if (subscription.creditsRemaining === null && subscription.plan.type !== 'SUBSCRIPTION') {
        throw bookingError('This plan does not include unlimited session access.', 409)
      }

      const seat = await tx.classSession.updateMany({
        where: {
          id: sessionId,
          status: 'SCHEDULED',
          startsAt: { gt: now },
          bookedCount: { lt: session.capacity },
        },
        data: { bookedCount: { increment: 1 } },
      })
      if (!seat.count) {
        const latestSession = await tx.classSession.findUnique({
          where: { id: sessionId },
          select: { status: true, startsAt: true, bookedCount: true, capacity: true },
        })
        if (!latestSession || latestSession.status !== 'SCHEDULED' || latestSession.startsAt <= now) {
          throw bookingError('This session is no longer open for booking.', 409)
        }
        const existingBooking = await tx.booking.findFirst({
          where: { sessionId, userId, status: 'BOOKED' },
          select: { id: true },
        })
        if (existingBooking) throw bookingError('You have already booked this session.', 409)
        const latestPosition = await tx.waitlistEntry.aggregate({
          where: { sessionId },
          _max: { position: true },
        })
        const position = (latestPosition._max.position || 0) + 1
        const entry = await tx.waitlistEntry.create({ data: { sessionId, userId, position } })
        return { waitlisted: true, position: entry.position, alreadyWaitlisted: false }
      }

      let updatedSubscription = subscription
      const creditUsed = subscription.creditsRemaining !== null
      if (creditUsed) {
        const credit = await tx.subscription.updateMany({
          where: { id: subscription.id, creditsRemaining: { gt: 0 }, currentPeriodEnd: { gt: now } },
          data: { creditsRemaining: { decrement: 1 } },
        })
        if (!credit.count) throw bookingError('No class credits remain on your current plan.', 402)
        updatedSubscription = await tx.subscription.findUnique({ where: { id: subscription.id } })
        await tx.creditLedger.create({
          data: {
            userId,
            subscriptionId: subscription.id,
            reason: 'BOOKING',
            delta: -1,
            balanceAfter: updatedSubscription.creditsRemaining,
            note: `Booked ${session.class.title}`,
          },
        })
      }

      let booking
      const bookingData = {
        subscriptionId: subscription.id,
        status: 'BOOKED',
        creditUsed,
        cancelledAt: null,
        cancelReason: null,
      }
      if (cancelledBooking) {
        const reclaimedBooking = await tx.booking.updateMany({
          where: { id: cancelledBooking.id, userId, status: 'CANCELLED' },
          data: bookingData,
        })
        if (!reclaimedBooking.count) throw bookingError('This session booking has already changed.', 409)
        booking = await tx.booking.findUnique({ where: { id: cancelledBooking.id } })
      } else {
        booking = await tx.booking.create({
          data: { sessionId, userId, ...bookingData },
        })
      }
      if (tx.user?.updateMany) {
        await tx.user.updateMany({
          where: { id: userId, firstBookingAt: null },
          data: { firstBookingAt: now },
        })
      }
      if (tx.activationEvent?.upsert) {
        await tx.activationEvent.upsert({
          where: {
            userId_type_dedupeKey: {
              userId,
              type: 'first_booking_made',
              dedupeKey: 'once',
            },
          },
          update: {},
          create: {
            userId,
            type: 'first_booking_made',
            dedupeKey: 'once',
            metadata: { sessionId },
          },
        })
      }
      if (waitlistEntry) {
        await tx.waitlistEntry.delete({ where: { id: waitlistEntry.id } })
      }
      const startsAtTime = session.startsAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      await tx.notification.create({
        data: {
          userId,
          sessionId,
          type: 'BOOKING_CONFIRMED',
          channel: 'IN_APP',
          title: `Booking Confirmed: ${session.class.title}`,
          body: `You are booked for ${startsAtTime}.`,
          payload: { actionUrl: '/dashboard/bookings' },
          status: 'QUEUED',
        },
      })
      return {
        bookingId: booking.id,
        bookingNumber: `BK-${booking.id.slice(-6).toUpperCase()}`,
        waitlisted: false,
        creditsRemaining: updatedSubscription.creditsRemaining,
      }
    })

    return res.status(200).json({ success: true, ...result })
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ error: 'You already have a booking or waitlist entry for this session.' })
    }
    const statusCode = Number.isInteger(error?.statusCode) ? error.statusCode : 500
    if (statusCode >= 500) console.error('Booking transaction error:', error)
    return res.status(statusCode).json({
      error: error.message || 'Failed to book this session.',
      ...(error?.code ? { code: error.code } : {}),
    })
  }
}
