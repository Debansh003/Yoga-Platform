import prisma from '../config/prisma.js'
import {
  getMetricValueForMilestone,
  getUserPracticeMetrics,
} from '../modules/certificates/certificates.metrics.js'

function unitForMilestoneType(type) {
  switch (type) {
    case 'TOTAL_HOURS':
      return 'hours'
    case 'STREAK_DAYS':
      return 'days'
    default:
      return 'classes'
  }
}

export async function getMyMilestones(req, res, database = prisma) {
  try {
    const userId = req.dbUser?.id
    if (!userId) return res.status(401).json({ error: 'Unauthorized' })

    const metricsPromise =
      typeof database.attendance?.findMany === 'function'
        ? getUserPracticeMetrics(database, userId, req.dbUser.timezone || 'Asia/Kolkata')
        : database.attendance
            .count({
              where: { userId, status: { in: ['ATTENDED', 'LATE'] } },
            })
            .then((count) => ({
              classes: count,
              totalMinutes: 0,
              totalHours: 0,
              completedHours: 0,
              currentStreak: 0,
              longestStreak: 0,
            }))

    const [metrics, milestones, certificates] = await Promise.all([
      metricsPromise,
      database.milestone.findMany({
        orderBy: [{ sortOrder: 'asc' }, { threshold: 'asc' }],
      }),
      database.certificate.findMany({
        where: { userId },
        select: { milestoneId: true, status: true },
      }),
    ])

    const activeMilestones = (milestones || []).filter((milestone) => milestone.isActive !== false)
    const earnedMilestoneIds = new Set(
      (certificates || []).map((certificate) => certificate.milestoneId).filter(Boolean),
    )

    const enriched = activeMilestones.map((milestone) => {
      const type = milestone.type || 'CLASS_COUNT'
      const current = getMetricValueForMilestone(metrics, type)
      const target = Math.max(1, Number(milestone.threshold || 1))
      const completed = earnedMilestoneIds.has(milestone.id) || current >= target
      const progressPercent = completed
        ? 100
        : Math.min(99, Math.round((current / target) * 100))

      return {
        id: milestone.id,
        key: milestone.key || null,
        name: milestone.name,
        description: milestone.description || null,
        type,
        unit: unitForMilestoneType(type),
        threshold: milestone.threshold,
        current,
        target,
        progressPercent,
        completed,
      }
    })

    const nextCandidate =
      [...enriched]
        .filter((item) => !item.completed && item.threshold > item.current)
        .sort((a, b) => b.progressPercent - a.progressPercent || a.target - b.target)[0] || null

    return res.status(200).json({
      nextMilestone: nextCandidate
        ? {
            name: nextCandidate.name,
            current: nextCandidate.current,
            target: nextCandidate.target,
            progressPercent: nextCandidate.progressPercent,
            ...(nextCandidate.type && nextCandidate.key
              ? { type: nextCandidate.type, unit: nextCandidate.unit, key: nextCandidate.key }
              : {}),
          }
        : null,
      allMilestones: enriched.map((item) => ({
        id: item.id,
        ...(item.key ? { key: item.key } : {}),
        name: item.name,
        ...(item.description ? { description: item.description } : {}),
        ...(item.type ? { type: item.type, unit: item.unit } : {}),
        threshold: item.threshold,
        current: item.current,
        progressPercent: item.progressPercent,
        completed: item.completed,
      })),
      metrics,
    })
  } catch (error) {
    console.error('Get student milestones error:', error)
    return res.status(500).json({ error: 'Unable to load your milestones.' })
  }
}
