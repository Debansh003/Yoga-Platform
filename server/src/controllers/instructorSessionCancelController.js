import { z } from 'zod'
import prisma from '../config/prisma.js'

const cancelSchema = z.object({
  reason: z.string().min(5, 'A clear cancellation reason is mandatory'),
})

/**
 * Express migration of POST /api/instructor/sessions/:id/cancel.
 * Mount behind Supabase authentication and instructor/admin authorization.
 * req.dbUser must be the authenticated database user.
 */
export async function cancelInstructorSession(req, res) {
  try {
    const dbUser = req.dbUser
    if (!dbUser?.id) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    const parsed = cancelSchema.safeParse(req.body || {})
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Validation error',
      })
    }
    const { reason } = parsed.data

    const instructorProfile = await prisma.instructorProfile.findUnique({
      where: { userId: dbUser.id },
    })

    if (
      !instructorProfile ||
      instructorProfile.approvalStatus !== 'APPROVED' ||
      !instructorProfile.isActive
    ) {
      return res.status(403).json({
        error: 'Instructor profile not found, inactive, or not approved',
      })
    }

    const sessionId = req.params.id
    const session = await prisma.classSession.findFirst({
      where: {
        id: sessionId,
        OR: [
          { class: { instructorId: instructorProfile.id } },
          { substituteInstructorId: instructorProfile.id },
        ],
      },
      include: {
        class: { select: { title: true } },
        bookings: {
          where: { status: 'BOOKED' },
          select: { id: true, userId: true, creditUsed: true },
        },
      },
    })

    if (!session) {
      return res.status(404).json({ error: 'Session not found or not owned by you' })
    }

    if (session.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Session is already cancelled' })
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedSession = await tx.classSession.update({
        where: { id: sessionId },
        data: {
          status: 'CANCELLED',
          cancelledReason: reason,
        },
      })

      for (const booking of session.bookings) {
        await tx.booking.update({
          where: { id: booking.id },
          data: { status: 'CANCELLED' },
        })

        if (booking.creditUsed) {
          const subscription = await tx.subscription.findFirst({
            where: { userId: booking.userId },
            orderBy: { createdAt: 'desc' },
          })

          const currentCredits = subscription?.creditsRemaining ?? 5
          const newBalance = currentCredits + 1

          if (subscription) {
            await tx.subscription.update({
              where: { id: subscription.id },
              data: { creditsRemaining: newBalance },
            })
          }

          await tx.creditLedger.create({
            data: {
              userId: booking.userId,
              subscriptionId: subscription?.id,
              bookingId: booking.id,
              delta: 1,
              balanceAfter: newBalance,
              reason: 'CANCELLATION_REFUND',
              note: `Class session '${session.class.title}' was cancelled by teacher: ${reason}`,
            },
          })
        }

        await tx.notification.create({
          data: {
            userId: booking.userId,
            sessionId: session.id,
            type: 'CLASS_CANCELLED',
            channel: 'IN_APP',
            title: `Session Cancelled: ${session.class.title}`,
            body: `Your upcoming class session was cancelled by the instructor. Reason: ${reason}. Any credits used have been refunded.`,
          },
        })
      }

      await tx.waitlistEntry.deleteMany({
        where: { sessionId: session.id },
      })

      await tx.auditLog.create({
        data: {
          actorId: dbUser.id,
          action: 'INSTRUCTOR_CANCEL_SESSION',
          entity: 'ClassSession',
          entityId: session.id,
          metadata: {
            instructorId: instructorProfile.id,
            classTitle: session.class.title,
            affectedBookingsCount: session.bookings.length,
            reason,
          },
        },
      })

      return updatedSession
    })

    return res.status(200).json({
      success: true,
      message: `Session cancelled. ${session.bookings.length} students refunded and notified.`,
      session: result,
    })
  } catch (error) {
    console.error('Error cancelling instructor session:', error)
    return res.status(500).json({ error: 'Failed to cancel session' })
  }
}
