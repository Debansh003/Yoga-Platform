import { z } from 'zod'
import prisma from '../config/prisma.js'
import { certificatesService } from '../modules/certificates/certificates.service.js'

const meetingLinkSchema = z.object({
  meetingUrl: z.string().trim().url().max(2048),
})

function isSafeMeetingUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password
  } catch {
    return false
  }
}

async function findInstructorSession(database, dbUser, sessionId) {
  if (dbUser?.role !== 'INSTRUCTOR') {
    return { error: 'An approved instructor account is required.', status: 403 }
  }

  const profile = await database.instructorProfile.findUnique({
    where: { userId: dbUser.id },
    select: { id: true, approvalStatus: true, isActive: true },
  })
  if (!profile || profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
    return { error: 'An active, approved instructor account is required.', status: 403 }
  }

  const session = await database.classSession.findFirst({
    where: {
      id: sessionId,
      OR: [
        { class: { instructorId: profile.id } },
        { substituteInstructorId: profile.id },
      ],
    },
  })
  if (!session) return { error: 'Session not found or not assigned to you.', status: 404 }
  return { profile, session }
}

export async function updateSessionMeetingLink(req, res, database = prisma) {
  if (!req.dbUser?.id) return res.status(401).json({ error: 'Authentication required.' })

  const parsed = meetingLinkSchema.safeParse(req.body || {})
  if (!parsed.success || !isSafeMeetingUrl(parsed.data?.meetingUrl)) {
    return res.status(400).json({ error: 'Enter a valid HTTPS meeting URL.' })
  }

  try {
    let session
    if (req.dbUser.role === 'ADMIN') {
      session = await database.classSession.findUnique({ where: { id: req.params.id } })
      if (!session) return res.status(404).json({ error: 'Session not found.' })
    } else {
      const access = await findInstructorSession(database, req.dbUser, req.params.id)
      if (access.error) return res.status(access.status).json({ error: access.error })
      session = access.session
    }

    if (session.status !== 'SCHEDULED') {
      return res.status(409).json({ error: 'Meeting links can only be changed before a session starts.' })
    }

    const updated = await database.classSession.updateMany({
      where: { id: session.id, status: 'SCHEDULED' },
      data: { videoRoomUrl: parsed.data.meetingUrl },
    })
    if (!updated.count) return res.status(409).json({ error: 'The session state changed. Reload and try again.' })

    return res.status(200).json({ success: true, meetingUrl: parsed.data.meetingUrl })
  } catch (error) {
    console.error('Update session meeting link error:', error)
    return res.status(500).json({ error: 'Unable to update the meeting link.' })
  }
}

export async function startInstructorSession(req, res, database = prisma) {
  if (!req.dbUser?.id) return res.status(401).json({ error: 'Authentication required.' })

  try {
    const access = await findInstructorSession(database, req.dbUser, req.params.id)
    if (access.error) return res.status(access.status).json({ error: access.error })
    const { session } = access

    if (session.status !== 'SCHEDULED') {
      return res.status(409).json({ error: 'Only scheduled sessions can be started.' })
    }
    if (!session.videoRoomUrl) {
      return res.status(409).json({ error: 'Add a meeting link before starting the session.' })
    }

    const now = new Date()
    if (session.startsAt > now || session.endsAt <= now) {
      return res.status(409).json({ error: 'The session can only be started during its scheduled time.' })
    }

    const changed = await database.classSession.updateMany({
      where: {
        id: session.id,
        status: 'SCHEDULED',
        startsAt: { lte: now },
        endsAt: { gt: now },
        videoRoomUrl: { not: null },
      },
      data: { status: 'LIVE' },
    })
    if (!changed.count) return res.status(409).json({ error: 'The session state changed. Reload and try again.' })

    return res.status(200).json({ success: true, status: 'LIVE' })
  } catch (error) {
    console.error('Start instructor session error:', error)
    return res.status(500).json({ error: 'Unable to start the session.' })
  }
}

export async function completeInstructorSession(
  req,
  res,
  database = prisma,
  certService = certificatesService,
) {
  if (!req.dbUser?.id) return res.status(401).json({ error: 'Authentication required.' })

  try {
    const access = await findInstructorSession(database, req.dbUser, req.params.id)
    if (access.error) return res.status(access.status).json({ error: access.error })
    if (access.session.status !== 'LIVE') {
      return res.status(409).json({ error: 'Only live sessions can be completed.' })
    }

    const runInTx =
      typeof database.$transaction === 'function'
        ? (fn) => database.$transaction(fn)
        : (fn) => fn(database)

    const outcome = await runInTx(async (tx) => {
      const changed = await tx.classSession.updateMany({
        where: { id: access.session.id, status: 'LIVE' },
        data: { status: 'COMPLETED' },
      })
      if (!changed.count) return { conflict: true }

      if (typeof tx.attendance?.findMany === 'function') {
        const attendees = await tx.attendance.findMany({
          where: {
            sessionId: access.session.id,
            status: { in: ['ATTENDED', 'LATE'] },
            booking: { status: { in: ['BOOKED', 'COMPLETED'] } },
          },
          select: { userId: true },
        })
        const uniqueUserIds = [...new Set(attendees.map((row) => row.userId).filter(Boolean))]
        for (const attendeeUserId of uniqueUserIds) {
          await certService.evaluateMilestones(tx, attendeeUserId, {
            actorId: req.dbUser.id,
            reason: 'session_completed',
          })
        }
      }

      return { conflict: false }
    })

    if (outcome.conflict) {
      return res.status(409).json({ error: 'The session state changed. Reload and try again.' })
    }

    return res.status(200).json({ success: true, status: 'COMPLETED' })
  } catch (error) {
    console.error('Complete instructor session error:', error)
    return res.status(500).json({ error: 'Unable to complete the session.' })
  }
}

export async function getStudentMeetingLink(req, res, database = prisma) {
  if (!req.dbUser?.id) return res.status(401).json({ error: 'Authentication required.' })
  const now = new Date()

  try {
    const booking = await database.booking.findFirst({
      where: {
        sessionId: req.params.id,
        userId: req.dbUser.id,
        status: 'BOOKED',
      },
      include: {
        session: {
          select: {
            status: true,
            startsAt: true,
            endsAt: true,
            videoRoomUrl: true,
          },
        },
        subscription: {
          select: {
            status: true,
            currentPeriodEnd: true,
          },
        },
      },
    })

    if (!booking) return res.status(403).json({ error: 'A valid booking is required to join this session.' })
    if (!booking.subscription || !['ACTIVE', 'TRIALING'].includes(booking.subscription.status) ||
        booking.subscription.currentPeriodEnd <= now) {
      return res.status(403).json({ error: 'An active membership is required to join this session.' })
    }
    if (booking.session.status !== 'LIVE' || booking.session.startsAt > now || booking.session.endsAt <= now) {
      return res.status(409).json({ error: 'This session is not currently live.' })
    }
    if (!booking.session.videoRoomUrl) {
      return res.status(409).json({ error: 'The instructor has not configured a meeting link for this session.' })
    }

    return res.status(200).json({ meetingUrl: booking.session.videoRoomUrl })
  } catch (error) {
    console.error('Get student meeting link error:', error)
    return res.status(500).json({ error: 'Unable to join this session.' })
  }
}
