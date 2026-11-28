import prisma from '../config/prisma.js'

/**
 * Resolve the instructor profile for the authenticated user.
 * Mirrors the instructor API authorization behavior used by the other
 * migrated instructor controllers, including administrator preview access.
 */
async function getInstructorProfile(req) {
  const dbUser = req.dbUser

  if (!dbUser?.id) {
    return { error: 'Authentication required', status: 401 }
  }

  let profile = await prisma.instructorProfile.findUnique({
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

// GET /api/instructor/students
export async function getInstructorStudents(req, res) {
  try {
    const auth = await getInstructorProfile(req)
    if (auth.error) {
      return res.status(auth.status).json({ error: auth.error })
    }

    const { id: instructorId } = auth.profile

    const sessionWhere = {
      OR: [
        { class: { instructorId } },
        { substituteInstructorId: instructorId },
      ],
    }

    const [bookings, attendances] = await Promise.all([
      prisma.booking.findMany({
        where: {
          status: { in: ['BOOKED', 'COMPLETED'] },
          session: sessionWhere,
        },
        include: {
          user: { select: { id: true, name: true, image: true, experienceLevel: true } },
        },
      }),
      prisma.attendance.findMany({
        where: { session: sessionWhere },
        include: {
          user: { select: { id: true, name: true, image: true, experienceLevel: true } },
          session: { select: { startsAt: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ])

    const studentMap = new Map()

    for (const booking of bookings) {
      if (!studentMap.has(booking.userId)) {
        studentMap.set(booking.userId, {
          id: booking.user.id,
          name: booking.user.name,
          image: booking.user.image,
          level: booking.user.experienceLevel || 'BEGINNER',
          attendanceCount: 0,
          lastAttendedAt: null,
        })
      }
    }

    for (const attendance of attendances) {
      if (!studentMap.has(attendance.userId)) {
        studentMap.set(attendance.userId, {
          id: attendance.user.id,
          name: attendance.user.name,
          image: attendance.user.image,
          level: attendance.user.experienceLevel || 'BEGINNER',
          attendanceCount: 0,
          lastAttendedAt: null,
        })
      }

      const student = studentMap.get(attendance.userId)
      if (attendance.status === 'ATTENDED' || attendance.status === 'LATE') {
        student.attendanceCount += 1
      }
      if (!student.lastAttendedAt && (attendance.status === 'ATTENDED' || attendance.status === 'LATE')) {
        student.lastAttendedAt = attendance.session.startsAt.toISOString()
      }
    }

    return res.status(200).json({
      students: Array.from(studentMap.values()),
    })
  } catch (error) {
    console.error('Error in GET /api/instructor/students:', error)
    return res.status(500).json({ error: 'Failed to fetch student list' })
  }
}
