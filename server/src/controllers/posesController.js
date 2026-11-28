import prisma from '../config/prisma.js'

export async function getPoses(req, res) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
    const difficulty = req.query.difficulty

    const whereClause = {}

    if (q) {
      whereClause.OR = [
        { englishName: { contains: q, mode: 'insensitive' } },
        { sanskritName: { contains: q, mode: 'insensitive' } },
      ]
    }

    if (typeof difficulty === 'string' && difficulty.length > 0) {
      whereClause.difficulty = difficulty
    }

    const poses = await prisma.pose.findMany({
      where: whereClause,
      orderBy: { englishName: 'asc' },
    })

    return res.status(200).json({ poses })
  } catch (error) {
    console.error('Get poses error:', error)
    return res.status(500).json({ error: 'Unable to load poses.' })
  }
}
