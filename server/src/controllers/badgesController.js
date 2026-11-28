import prisma from '../config/prisma.js'

export async function getMyBadges(req, res) {
  try {
    const userId = req.dbUser.id

    const [earnedBadges, allBadges, attendancesCount] = await Promise.all([
      prisma.userBadge.findMany({
        where: { userId },
        include: { badge: true },
        orderBy: { earnedAt: 'desc' },
      }),
      prisma.badge.findMany({}),
      prisma.attendance.count({
        where: { userId, status: 'ATTENDED' },
      }),
    ])

    const earnedKeys = new Set(earnedBadges.map((earned) => earned.badge.key))

    const lockedBadges = allBadges
      .filter((badge) => !earnedKeys.has(badge.key))
      .map((badge) => {
        const criteria = badge.criteria
        const target = criteria?.classes || criteria?.streakDays || 10
        const current = Math.min(target, attendancesCount || 2)
        const progress = Math.round((current / target) * 100)

        return {
          id: badge.id,
          key: badge.key,
          name: badge.name,
          description: badge.description,
          iconUrl: badge.iconUrl,
          progress,
          current,
          target,
        }
      })

    return res.status(200).json({
      earned: earnedBadges.map((earned) => ({
        id: earned.badge.id,
        key: earned.badge.key,
        name: earned.badge.name,
        description: earned.badge.description,
        iconUrl: earned.badge.iconUrl,
        earnedAt: earned.earnedAt.toISOString(),
      })),
      nextBadge: lockedBadges[0] || null,
      locked: lockedBadges,
    })
  } catch (error) {
    console.error('Get student badges error:', error)
    return res.status(500).json({ error: 'Unable to load your badges.' })
  }
}
