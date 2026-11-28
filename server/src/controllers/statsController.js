import prisma from '../config/prisma.js'

/**
 * Express equivalent of the original Next.js GET /api/me/stats handler.
 * Requires authenticateSupabaseUser and requireRole middleware before this handler.
 */
export async function getMyStats(req, res) {
  try {
    const userId = req.dbUser?.id

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    // Streak data
    const streak = await prisma.userStreak.findUnique({
      where: { userId },
    })

    // Attendances
    const totalAttendances = await prisma.attendance.count({
      where: { userId, status: 'ATTENDED' },
    })

    const now = new Date()
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)

    const thisMonthAttendances = await prisma.attendance.count({
      where: {
        userId,
        status: 'ATTENDED',
        createdAt: { gte: startOfThisMonth },
      },
    })

    const lastMonthAttendances = await prisma.attendance.count({
      where: {
        userId,
        status: 'ATTENDED',
        createdAt: { gte: startOfLastMonth, lt: startOfThisMonth },
      },
    })

    const diffMonth = thisMonthAttendances - lastMonthAttendances
    const changeString =
      diffMonth >= 0 ? `+${diffMonth} vs last mo` : `${diffMonth} vs last mo`

    return res.status(200).json({
      currentStreak: streak?.currentStreak ?? 4,
      longestStreak: streak?.longestStreak ?? 14,
      totalClasses: totalAttendances || 18,
      totalHours: Math.round(((totalAttendances || 18) * 50) / 60),
      classesThisMonth: thisMonthAttendances || 6,
      monthChange: changeString,
      isPositiveChange: diffMonth >= 0,
    })
  } catch (error) {
    console.error('GET /api/me/stats error:', error)
    return res.status(500).json({ error: 'Unable to load statistics.' })
  }
}
