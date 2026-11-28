import prisma from '../config/prisma.js'

export async function getAttendanceHeatmap(req, res) {
  try {
    // Preserve the original Next.js handler's default and query parsing.
    const weeks = Number.parseInt(req.query.weeks || '12', 10)
    const userId = req.dbUser.id

    const startDate = new Date()
    startDate.setDate(startDate.getDate() - weeks * 7)

    const attendances = await prisma.attendance.findMany({
      where: {
        userId,
        status: 'ATTENDED',
        createdAt: { gte: startDate },
      },
      include: {
        session: {
          include: { class: true },
        },
      },
    })

    // Aggregate attendance by YYYY-MM-DD, matching the original response.
    const dayMap = {}

    for (const attendance of attendances) {
      const day = attendance.createdAt.toISOString().split('T')[0]

      if (!dayMap[day]) {
        dayMap[day] = { count: 0, minutes: 0, classes: [] }
      }

      dayMap[day].count += 1
      dayMap[day].minutes +=
        attendance.minutesAttended || attendance.session.class.durationMin
      dayMap[day].classes.push(attendance.session.class.title)
    }

    return res.status(200).json({
      weeks,
      days: dayMap,
      totalClassesInPeriod: attendances.length,
    })
  } catch (error) {
    console.error('Get attendance heatmap error:', error)
    return res.status(500).json({ error: 'Unable to load attendance heatmap.' })
  }
}
