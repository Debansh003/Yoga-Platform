import { z } from 'zod'
import prisma from '../config/prisma.js'
import { certificatesService } from '../modules/certificates/certificates.service.js'

const disputeResponseSchema = z.object({
  decision: z.enum(['ACCEPT', 'DECLINE']),
  explanation: z.string().min(5, 'An explanation is required'),
})

/**
 * Resolve the instructor profile associated with the authenticated user.
 */
async function getInstructorProfile(req) {
  const dbUser = req.dbUser

  if (!dbUser?.id) {
    return { error: 'Authentication required', status: 401 }
  }

  const profile = await prisma.instructorProfile.findUnique({
    where: { userId: dbUser.id },
  })

  if (!profile) {
    return { error: 'Instructor profile not found or pending', status: 403 }
  }

  if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
    return {
      error: `Instructor account is ${String(profile.approvalStatus).toLowerCase()}`,
      status: 403,
    }
  }

  return { profile }
}

// GET /api/instructor/disputes
export async function getInstructorDisputes(req, res) {
  try {
    const auth = await getInstructorProfile(req)
    if (auth.error) {
      return res.status(auth.status).json({ error: auth.error })
    }

    const instructorId = auth.profile.id
    const disputes = await prisma.attendanceDispute.findMany({
      where: {
        attendance: {
          session: {
            OR: [
              { class: { instructorId } },
              { substituteInstructorId: instructorId },
            ],
          },
        },
      },
      include: {
        student: { select: { id: true, name: true, image: true } },
        attendance: {
          include: {
            session: {
              include: { class: { select: { title: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return res.status(200).json({
      disputes: disputes.map((dispute) => ({
        id: dispute.id,
        attendanceId: dispute.attendanceId,
        studentName: dispute.student.name,
        studentAvatar: dispute.student.image,
        message: dispute.message,
        status: dispute.status,
        response: dispute.response,
        resolvedAt: dispute.resolvedAt?.toISOString() || null,
        classTitle: dispute.attendance.session.class.title,
        sessionDate: dispute.attendance.session.startsAt.toISOString(),
        currentStatus: dispute.attendance.status,
        minutesAttended: dispute.attendance.minutesAttended,
        createdAt: dispute.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error('Error in GET /api/instructor/disputes:', error)
    return res.status(500).json({ error: 'Failed to fetch disputes' })
  }
}

// POST /api/instructor/disputes/:id/respond
export async function respondToInstructorDispute(req, res) {
  try {
    const auth = await getInstructorProfile(req)
    if (auth.error) {
      return res.status(auth.status).json({ error: auth.error })
    }

    const parsed = disputeResponseSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Validation error',
      })
    }

    const { decision, explanation } = parsed.data
    const disputeId = req.params.id
    const instructorId = auth.profile.id

    const dispute = await prisma.attendanceDispute.findFirst({
      where: {
        id: disputeId,
        attendance: {
          session: {
            OR: [
              { class: { instructorId } },
              { substituteInstructorId: instructorId },
            ],
          },
        },
      },
      include: { attendance: true },
    })

    if (!dispute) {
      return res.status(404).json({
        error: 'Dispute not found or unauthorized',
      })
    }

    await prisma.$transaction(async (tx) => {
      if (decision === 'ACCEPT') {
        await tx.attendance.update({
          where: { id: dispute.attendanceId },
          data: {
            status: 'ATTENDED',
            overrideNote: `Dispute accepted by instructor: ${explanation}`,
            markedBy: 'INSTRUCTOR',
            markedByUserId: req.dbUser.id,
          },
        })
      }

      await tx.attendanceDispute.update({
        where: { id: disputeId },
        data: {
          status: decision === 'ACCEPT' ? 'RESOLVED' : 'DECLINED',
          response: explanation,
          resolvedById: req.dbUser.id,
          resolvedAt: new Date(),
        },
      })

      await tx.notification.create({
        data: {
          userId: dispute.studentId,
          type: 'ANNOUNCEMENT',
          channel: 'IN_APP',
          title: `Attendance Dispute ${decision === 'ACCEPT' ? 'Resolved' : 'Declined'}`,
          body: `Your attendance dispute was reviewed by your instructor. Result: ${decision}. Note: ${explanation}`,
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'INSTRUCTOR_RESOLVE_DISPUTE',
          entity: 'AttendanceDispute',
          entityId: disputeId,
          metadata: {
            decision,
            explanation,
            studentId: dispute.studentId,
            attendanceId: dispute.attendanceId,
          },
        },
      })

      if (decision === 'ACCEPT') {
        await certificatesService.evaluateMilestones(tx, dispute.studentId, {
          actorId: req.dbUser.id,
          reason: 'dispute_accepted',
        })
      }
    })

    return res.status(200).json({
      success: true,
      message: `Dispute marked as ${decision}`,
    })
  } catch (error) {
    console.error('Error in dispute response:', error)
    return res.status(500).json({ error: 'Failed to process dispute' })
  }
}
