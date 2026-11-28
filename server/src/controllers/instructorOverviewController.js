import prisma from '../config/prisma.js'

/**
 * Express migration of GET /api/instructor/overview.
 * Requires authenticateSupabaseUser + requireRole('INSTRUCTOR', 'ADMIN')
 * before this controller so req.dbUser is populated.
 */
export async function getInstructorOverview(req, res) {
  try {
    const dbUser = req.dbUser

    if (!dbUser?.id) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    const profile = await prisma.instructorProfile.findUnique({
      where: { userId: dbUser.id },
    })

    if (!profile) {
      return res.status(403).json({ error: 'Instructor profile not found or pending' })
    }

    if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
      return res.status(403).json({
        error: `Instructor account is ${String(profile.approvalStatus).toLowerCase()}`,
      })
    }

    const instructorId = profile.id
    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)

    const instructorSessionWhere = {
      OR: [
        { class: { instructorId } },
        { substituteInstructorId: instructorId },
      ],
    }

    const todaySessions = await prisma.classSession.findMany({
      where: {
        ...instructorSessionWhere,
        startsAt: { gte: startOfToday, lt: endOfToday },
      },
      include: {
        class: { select: { title: true, style: true, level: true } },
        _count: { select: { bookings: true } },
      },
      orderBy: { startsAt: 'asc' },
    })

    const sessionsThisMonth = await prisma.classSession.count({
      where: {
        ...instructorSessionWhere,
        startsAt: { gte: startOfMonth, lte: now },
        status: 'COMPLETED',
      },
    })

    const sessionsLastMonth = await prisma.classSession.count({
      where: {
        ...instructorSessionWhere,
        startsAt: { gte: startOfLastMonth, lt: startOfMonth },
        status: 'COMPLETED',
      },
    })

    const [bookings, attendances] = await Promise.all([
      prisma.booking.findMany({
        where: {
          status: { in: ['BOOKED', 'COMPLETED'] },
          session: instructorSessionWhere,
        },
        select: { userId: true },
      }),
      prisma.attendance.findMany({
        where: { session: instructorSessionWhere },
        select: { userId: true },
      }),
    ])
    const uniqueStudentsTaught = new Set([
      ...bookings.map((booking) => booking.userId),
      ...attendances.map((attendance) => attendance.userId),
    ]).size

    const profileStats = await prisma.instructorProfile.findUnique({
      where: { id: instructorId },
      select: {
        ratingAvg: true,
        ratingCount: true,
        revenueSharePercent: true,
      },
    })

    const recentReviews = await prisma.review.findMany({
      where: { instructorId },
      take: 3,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { name: true, image: true } },
        session: { select: { class: { select: { title: true } } } },
        reply: true,
      },
    })

    const pendingDisputes = await prisma.attendanceDispute.count({
      where: {
        attendance: {
          session: instructorSessionWhere,
        },
        status: 'PENDING',
      },
    })

    const pendingSubstitutes = await prisma.substituteRequest.count({
      where: {
        substituteId: instructorId,
        status: 'PENDING',
      },
    })

    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    const upcomingWeekSessions = await prisma.classSession.findMany({
      where: {
        ...instructorSessionWhere,
        startsAt: { gte: now, lte: sevenDaysLater },
        status: { in: ['SCHEDULED', 'LIVE'] },
      },
      include: {
        class: { select: { title: true, style: true } },
      },
      orderBy: { startsAt: 'asc' },
      take: 12,
    })

    const monthlyPayouts = await prisma.instructorPayout.findMany({
      where: {
        instructorId,
        status: 'PAID',
        periodStart: { gte: startOfMonth, lte: now },
      },
      select: { amount: true },
    })
    const monthlyEarningsPaise = monthlyPayouts.reduce((total, payout) => total + payout.amount, 0)
    const allAttendance = await prisma.attendance.findMany({
      where: { session: instructorSessionWhere },
      select: { status: true },
    })
    const attendedCount = allAttendance.filter((item) => item.status === 'ATTENDED' || item.status === 'LATE').length
    const attendanceRate = allAttendance.length
      ? Math.round((attendedCount / allAttendance.length) * 100)
      : 0
    const [totalClasses, upcomingClasses, completedClasses] = await Promise.all([
      prisma.yogaClass.count({ where: { instructorId } }),
      prisma.classSession.count({
        where: {
          ...instructorSessionWhere,
          startsAt: { gte: now },
          status: { in: ['SCHEDULED', 'LIVE'] },
        },
      }),
      prisma.classSession.count({
        where: {
          ...instructorSessionWhere,
          startsAt: { lte: now },
          status: 'COMPLETED',
        },
      }),
    ])

    return res.status(200).json({
      summary: {
        totalClasses,
        upcomingClasses,
        completedClasses,
        totalStudents: uniqueStudentsTaught,
        averageRating: Number(profileStats?.ratingAvg || 0).toFixed(1),
        monthlyEarnings: monthlyEarningsPaise / 100,
      },
      kpis: {
        classesTaught: sessionsThisMonth,
        classesTaughtChange: `+${Math.max(1, sessionsThisMonth - sessionsLastMonth)} vs last mo`,
        totalStudents: uniqueStudentsTaught,
        totalStudentsChange: '0%',
        attendanceRate: `${attendanceRate}%`,
        attendanceRateChange: '0%',
        averageRating: Number(profileStats?.ratingAvg || 0).toFixed(1),
        ratingCount: profileStats?.ratingCount || 0,
        estimatedEarnings: monthlyEarningsPaise / 100,
        earningsChange: '0%',
        revenueSharePercent: profileStats?.revenueSharePercent || 50,
      },
      todaySessions: todaySessions.map((session) => ({
        id: session.id,
        title: session.class.title,
        style: session.class.style,
        level: session.class.level,
        startsAt: session.startsAt.toISOString(),
        endsAt: session.endsAt.toISOString(),
        bookedCount: session.bookedCount || session._count.bookings,
        capacity: session.capacity,
        status: session.status,
      })),
      upcomingWeek: upcomingWeekSessions.map((session) => ({
        id: session.id,
        title: session.class.title,
        style: session.class.style,
        startsAt: session.startsAt.toISOString(),
        bookedCount: session.bookedCount,
        capacity: session.capacity,
        fillPercentage: Math.round((session.bookedCount / Math.max(1, session.capacity)) * 100),
      })),
      actionItems: {
        pendingDisputes,
        pendingSubstitutes,
      },
      recentReviews: recentReviews.map((review) => {
        const nameParts = review.user.name.split(' ')
        return {
          id: review.id,
          studentName: `${nameParts[0]} ${nameParts[1]?.charAt(0) || ''}.`,
          rating: review.rating,
          comment: review.comment,
          className: review.session.class.title,
          createdAt: review.createdAt.toISOString(),
          hasReply: Boolean(review.reply),
        }
      }),
    })
  } catch (error) {
    console.error('Error in GET /api/instructor/overview:', error)
    return res.status(500).json({ error: 'Failed to load overview data' })
  }
}
