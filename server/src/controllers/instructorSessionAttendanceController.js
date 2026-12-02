import prisma from '../config/prisma.js'
import { certificatesService } from '../modules/certificates/certificates.service.js'

const ALLOWED_ATTENDANCE_STATUSES = new Set([
  'ATTENDED',
  'LATE',
  'MISSED',
  'EXCUSED',
])

/**
 * GET /api/instructor/sessions/:id/attendance
 * PATCH /api/instructor/sessions/:id/attendance
 *
 * Mount behind Supabase authentication and instructor/admin authorization.
 * req.dbUser must be the authenticated database user.
 */
async function getInstructorProfile(dbUser) {
  let profile = await prisma.instructorProfile.findUnique({
    where: { userId: dbUser.id },
  })

  return profile
}

function isApprovedInstructor(profile) {
  return Boolean(
    profile &&
    profile.approvalStatus === 'APPROVED' &&
    profile.isActive
  )
}

export async function getInstructorAttendance(req, res) {
  try {
    const profile = await getInstructorProfile(req.dbUser)
    if (!isApprovedInstructor(profile)) {
      return res.status(403).json({ error: 'Instructor profile not found, inactive, or not approved' })
    }

    const bookings = await prisma.booking.findMany({
      where: {
        status: { in: ['BOOKED', 'COMPLETED'] },
        session: {
          OR: [
            { class: { instructorId: profile.id } },
            { substituteInstructorId: profile.id },
          ],
        },
      },
      include: {
        user: { select: { id: true, name: true, image: true } },
        session: {
          include: { class: { select: { title: true } } },
        },
        attendance: true,
      },
      orderBy: { session: { startsAt: 'desc' } },
    })

    return res.status(200).json({
      attendance: bookings.map((booking) => ({
        id: booking.attendance?.id || null,
        attendanceId: booking.attendance?.id || null,
        bookingId: booking.id,
        sessionId: booking.sessionId,
        studentId: booking.user.id,
        studentName: booking.user.name,
        className: booking.session.class.title,
        date: booking.session.startsAt.toISOString(),
        status: booking.attendance?.status || 'SCHEDULED',
      })),
    })
  } catch (error) {
    console.error('GET instructor attendance error:', error)
    return res.status(500).json({ error: 'Unable to load attendance records.' })
  }
}

async function findOwnedSession(sessionId, instructorId) {
  return prisma.classSession.findFirst({
    where: {
      id: sessionId,
      OR: [
        { class: { instructorId } },
        { substituteInstructorId: instructorId },
      ],
    },
    include: {
      class: {
        select: {
          title: true,
          style: true,
        },
      },
    },
  })
}

export async function getInstructorSessionAttendance(req, res) {
  try {
    const dbUser = req.dbUser
    if (!dbUser?.id) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    const profile = await getInstructorProfile(dbUser)
    if (!isApprovedInstructor(profile)) {
      return res.status(403).json({ error: 'Instructor profile not found, inactive, or not approved' })
    }

    const sessionId = req.params.id
    const session = await findOwnedSession(sessionId, profile.id)

    if (!session) {
      return res.status(404).json({ error: 'Session not found or not owned by you' })
    }

    // Deliberately select only the student information the instructor needs.
    // Do not expose student email, phone, payment details, or raw limitations text.
    const bookings = await prisma.booking.findMany({
      where: {
        sessionId,
        status: { in: ['BOOKED', 'COMPLETED'] },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            image: true,
            experienceLevel: true,
            injuries: true,
          },
        },
        attendance: true,
      },
    })

    return res.status(200).json({
      session: {
        id: session.id,
        title: session.class.title,
        startsAt: session.startsAt.toISOString(),
        endsAt: session.endsAt.toISOString(),
        status: session.status,
      },
      roster: bookings.map((booking) => ({
        bookingId: booking.id,
        studentId: booking.user.id,
        name: booking.user.name,
        avatar: booking.user.image,
        experienceLevel: booking.user.experienceLevel || 'BEGINNER',
        hasPracticeAccommodations: Boolean(booking.user.injuries),
        attendanceId: booking.attendance?.id || null,
        // SCHEDULED is a display-only fallback; it is not an AttendanceStatus enum value.
        attendanceStatus: booking.attendance?.status || 'SCHEDULED',
        minutesAttended: booking.attendance?.minutesAttended || 0,
        markedBy: booking.attendance?.markedBy || 'AUTO',
        overrideNote: booking.attendance?.overrideNote || null,
      })),
    })
  } catch (error) {
    console.error('Error loading instructor session attendance:', error)
    return res.status(500).json({ error: 'Failed to load session roster' })
  }
}

export async function overrideInstructorSessionAttendance(req, res) {
  try {
    const dbUser = req.dbUser
    if (!dbUser?.id) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    const { attendanceId, bookingId, newStatus, overrideNote } = req.body || {}

    if (!ALLOWED_ATTENDANCE_STATUSES.has(newStatus)) {
      return res.status(400).json({ error: 'Invalid attendance status' })
    }
    if (typeof overrideNote !== 'string' || overrideNote.trim().length < 4) {
      return res.status(400).json({ error: 'A justification note is required for attendance override' })
    }

    const profile = await getInstructorProfile(dbUser)
    if (!isApprovedInstructor(profile)) {
      return res.status(403).json({ error: 'Instructor profile not found, inactive, or not approved' })
    }

    const sessionId = req.params.id
    const session = await findOwnedSession(sessionId, profile.id)
    if (!session) {
      return res.status(404).json({ error: 'Session not found or not owned by you' })
    }

    if (typeof bookingId !== 'string' || !bookingId.trim()) {
      return res.status(400).json({ error: 'Booking ID is required' })
    }

    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        sessionId,
        status: { in: ['BOOKED', 'COMPLETED'] },
      },
      include: { attendance: true },
    })
    if (!booking) {
      return res.status(404).json({ error: 'Enrolled student booking not found for this session' })
    }
    if (attendanceId && booking.attendance?.id !== attendanceId) {
      return res.status(404).json({ error: 'Attendance record not found for this student and session' })
    }

    const updatedAttendance = await prisma.$transaction(async (tx) => {
      const attendance = await tx.attendance.upsert({
        where: { bookingId: booking.id },
        create: {
          bookingId: booking.id,
          userId: booking.userId,
          sessionId,
          status: newStatus,
          markedBy: 'INSTRUCTOR',
          markedByUserId: dbUser.id,
          overrideNote: overrideNote.trim(),
        },
        update: {
          status: newStatus,
          markedBy: 'INSTRUCTOR',
          markedByUserId: dbUser.id,
          overrideNote: overrideNote.trim(),
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: dbUser.id,
          action: 'INSTRUCTOR_ATTENDANCE_OVERRIDE',
          entity: 'Attendance',
          entityId: attendance.id,
          metadata: {
            instructorId: profile.id,
            sessionId,
            newStatus,
            overrideNote: overrideNote.trim(),
          },
        },
      })

      if (newStatus === 'ATTENDED' || newStatus === 'LATE') {
        await certificatesService.evaluateMilestones(tx, booking.userId, {
          actorId: dbUser.id,
          reason: 'attendance_override',
        })
      }

      return attendance
    })

    return res.status(200).json({
      success: true,
      attendance: updatedAttendance,
    })
  } catch (error) {
    console.error('Error overriding instructor session attendance:', error)
    return res.status(500).json({ error: 'Failed to update attendance' })
  }
}
