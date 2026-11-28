import prisma from '../config/prisma.js'

function cancellationError(message, statusCode = 409) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

/**
 * DELETE /api/bookings/:id
 * Cancels a booking owned by the authenticated student.
 * Mirrors the original Next.js handler while using Express req/res.
 */
export async function cancelBooking(req, res) {
  const bookingId = req.params.id
  const userId = req.dbUser?.id

  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' })
  }

  if (!bookingId) {
    return res.status(400).json({ error: 'Booking ID is required.' })
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: {
          session: {
            include: { class: true },
          },
        },
      })

      if (!booking || booking.userId !== userId) {
        throw cancellationError('Booking not found.', 404)
      }

      if (booking.status !== 'BOOKED') {
        throw cancellationError('Only active bookings can be cancelled.')
      }
      if (booking.session.startsAt <= new Date()) {
        throw cancellationError('A session that has started can no longer be cancelled.')
      }

      const cancellation = await tx.booking.updateMany({
        where: { id: bookingId, userId, status: 'BOOKED' },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
        },
      })
      if (!cancellation.count) {
        throw cancellationError('This booking is no longer active.')
      }

      const releasedSeat = await tx.classSession.updateMany({
        where: { id: booking.sessionId, bookedCount: { gt: 0 } },
        data: { bookedCount: { decrement: 1 } },
      })
      if (!releasedSeat.count) throw cancellationError('Session booking count is inconsistent; contact support.', 500)

      // Credits are refunded only when cancellation is at least two hours
      // before the session and the booking consumed a subscription credit.
      const now = Date.now()
      const sessionStart = new Date(booking.session.startsAt).getTime()
      const hoursUntilStart = (sessionStart - now) / (1000 * 60 * 60)

      let refunded = false

      if (
        hoursUntilStart >= 2 &&
        booking.creditUsed &&
        booking.subscriptionId
      ) {
        const subscription = await tx.subscription.findUnique({
          where: { id: booking.subscriptionId },
        })

        if (
          subscription &&
          subscription.creditsRemaining !== null &&
          subscription.currentPeriodEnd > new Date() &&
          ['ACTIVE', 'TRIALING'].includes(subscription.status)
        ) {
          const newBalance = subscription.creditsRemaining + 1

          await tx.subscription.update({
            where: { id: subscription.id },
            data: { creditsRemaining: newBalance },
          })

          await tx.creditLedger.create({
            data: {
              userId,
              subscriptionId: subscription.id,
              reason: 'CANCELLATION_REFUND',
              delta: 1,
              balanceAfter: newBalance,
              note: `Refund for early cancellation of ${booking.session.class.title}`,
            },
          })

          refunded = true
        }
      }

      // Promote the earliest waitlisted user when a place becomes available.
      const nextWaitlisted = await tx.waitlistEntry.findFirst({
        where: { sessionId: booking.sessionId, promotedAt: null },
        orderBy: { position: 'asc' },
      })

      if (nextWaitlisted) {
        await tx.waitlistEntry.update({
          where: { id: nextWaitlisted.id },
          data: { promotedAt: new Date() },
        })

        await tx.notification.create({
          data: {
            userId: nextWaitlisted.userId,
            sessionId: booking.sessionId,
            type: 'WAITLIST_PROMOTED',
            channel: 'IN_APP',
            title: `Spot opened! ${booking.session.class.title}`,
            body: 'A spot opened for your waitlisted class. Book it from the schedule while it remains available.',
            payload: { actionUrl: '/dashboard/schedule' },
            status: 'QUEUED',
          },
        })
      }

      return {
        success: true,
        refunded,
        message: refunded
          ? 'Booking cancelled. 1 class credit was refunded to your balance.'
          : 'Booking cancelled.',
      }
    })

    return res.status(200).json(result)
  } catch (error) {
    console.error('Cancel booking error:', error)
    const statusCode = Number.isInteger(error?.statusCode) ? error.statusCode : 500
    return res.status(statusCode).json({
      error: statusCode >= 500 ? 'Unable to cancel booking. Please contact support if the issue continues.' : error.message,
    })
  }
}
