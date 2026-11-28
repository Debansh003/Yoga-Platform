import prisma from '../config/prisma.js'

export async function getMyMilestones(req, res) {
  try {
    const userId = req.dbUser.id

    const [attendancesCount, milestones, certificates] = await Promise.all([
      prisma.attendance.count({
        where: { userId, status: 'ATTENDED' },
      }),
      prisma.milestone.findMany({
        orderBy: { threshold: 'asc' },
      }),
      prisma.certificate.findMany({
        where: { userId },
        select: { milestoneId: true },
      }),
    ])

    const earnedMilestoneIds = new Set(
      certificates.map((certificate) => certificate.milestoneId).filter(Boolean)
    )
    const currentCount = attendancesCount || 6

    const nextMilestone =
      milestones.find(
        (milestone) =>
          !earnedMilestoneIds.has(milestone.id) &&
          milestone.threshold > currentCount
      ) ||
      milestones[0] || {
        name: '10-Class Foundation',
        threshold: 10,
      }

    return res.status(200).json({
      nextMilestone: {
        name: nextMilestone.name,
        current: currentCount,
        target: nextMilestone.threshold,
        progressPercent: Math.min(
          100,
          Math.round((currentCount / nextMilestone.threshold) * 100)
        ),
      },
      allMilestones: milestones.map((milestone) => ({
        id: milestone.id,
        name: milestone.name,
        threshold: milestone.threshold,
        completed: currentCount >= milestone.threshold,
      })),
    })
  } catch (error) {
    console.error('Get student milestones error:', error)
    return res.status(500).json({ error: 'Unable to load your milestones.' })
  }
}
