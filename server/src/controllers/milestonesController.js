import prisma from '../config/prisma.js'

export async function getMyMilestones(req, res, database = prisma) {
  try {
    const userId = req.dbUser?.id
    if (!userId) return res.status(401).json({ error: 'Unauthorized' })

    const [attendancesCount, milestones, certificates] = await Promise.all([
      database.attendance.count({
        where: { userId, status: { in: ['ATTENDED', 'LATE'] } },
      }),
      database.milestone.findMany({ orderBy: { threshold: 'asc' } }),
      database.certificate.findMany({
        where: { userId },
        select: { milestoneId: true },
      }),
    ])

    const earnedMilestoneIds = new Set(
      certificates.map((certificate) => certificate.milestoneId).filter(Boolean)
    )
    const nextMilestone = milestones.find((milestone) =>
      !earnedMilestoneIds.has(milestone.id) && milestone.threshold > attendancesCount
    ) || null

    return res.status(200).json({
      nextMilestone: nextMilestone ? {
        name: nextMilestone.name,
        current: attendancesCount,
        target: nextMilestone.threshold,
        progressPercent: Math.min(100, Math.round((attendancesCount / nextMilestone.threshold) * 100)),
      } : null,
      allMilestones: milestones.map((milestone) => ({
        id: milestone.id,
        name: milestone.name,
        threshold: milestone.threshold,
        completed: earnedMilestoneIds.has(milestone.id) || attendancesCount >= milestone.threshold,
      })),
    })
  } catch (error) {
    console.error('Get student milestones error:', error)
    return res.status(500).json({ error: 'Unable to load your milestones.' })
  }
}
