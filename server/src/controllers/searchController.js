import prisma from '../config/prisma.js'

/**
 * GET /api/search?q=<query>
 * Public search across yoga classes, instructors, and poses.
 * Migrated from src/app/api/search/route.ts.
 */
export async function searchAll(req, res) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''

    if (!q) {
      return res.status(200).json({ results: [] })
    }

    const [classes, instructors, poses] = await Promise.all([
      prisma.yogaClass.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 4,
        include: {
          instructor: {
            include: {
              user: true,
            },
          },
        },
      }),
      prisma.user.findMany({
        where: {
          role: 'INSTRUCTOR',
          name: { contains: q, mode: 'insensitive' },
        },
        take: 3,
        include: {
          instructorProfile: true,
        },
      }),
      prisma.pose.findMany({
        where: {
          OR: [
            { englishName: { contains: q, mode: 'insensitive' } },
            { sanskritName: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 4,
      }),
    ])

    const results = []

    for (const yogaClass of classes) {
      results.push({
        type: 'class',
        id: yogaClass.id,
        title: yogaClass.title,
        subtitle: `${yogaClass.style} • ${yogaClass.durationMin} mins • by ${yogaClass.instructor.user.name}`,
        href: `/dashboard/schedule?style=${yogaClass.style}`,
      })
    }

    for (const instructor of instructors) {
      results.push({
        type: 'instructor',
        id: instructor.id,
        title: instructor.name,
        subtitle: `Yoga Instructor • ⭐ ${Number(instructor.instructorProfile?.ratingAvg || 5.0).toFixed(1)}`,
        href: '/dashboard/schedule',
      })
    }

    for (const pose of poses) {
      results.push({
        type: 'pose',
        id: pose.id,
        title: `${pose.englishName} (${pose.sanskritName || ''})`,
        subtitle: `${pose.difficulty} • ${pose.benefits.slice(0, 2).join(', ')}`,
        href: `/dashboard/poses#${pose.slug}`,
      })
    }

    return res.status(200).json({ results })
  } catch (error) {
    console.error('Global search error:', error)
    return res.status(500).json({ error: 'Unable to complete search.' })
  }
}
