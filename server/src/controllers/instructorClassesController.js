import { z } from 'zod'
import prisma from '../config/prisma.js'

// These values match the ClassStyle enum in the supplied Prisma schema.
// The original Next.js Zod schema listed additional styles that the current
// database enum cannot store (KUNDALINI, RESTORATIVE, PRANAYAMA, etc.).
const createClassSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  style: z.enum([
    'HATHA',
    'VINYASA',
    'ASHTANGA',
    'YIN',
    'POWER',
    'PRENATAL',
    'MEDITATION',
    'BREATHWORK',
  ]),
  level: z.enum(['ALL_LEVELS', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  durationMin: z.number().min(15).max(180).default(60),
  capacity: z.number().min(1).max(500).default(30),
  propsNeeded: z.array(z.string()).default([]),
  benefits: z.array(z.string()).default([]),
  startTimeLocal: z.string().optional(),
  recurrenceRule: z.string().optional(),
})

async function getInstructorApiAuth(dbUser) {
  if (!dbUser?.id) {
    return { error: 'Authentication required', status: 401 }
  }

  if (dbUser.role !== 'INSTRUCTOR' && dbUser.role !== 'ADMIN') {
    return { error: 'Forbidden: Instructor role required', status: 403 }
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

  return { instructorId: profile.id, userId: dbUser.id, user: dbUser, profile }
}

/** Express migration of GET /api/instructor/classes. */
export async function getInstructorClasses(req, res) {
  try {
    const auth = await getInstructorApiAuth(req.dbUser)
    if (auth.error) {
      return res.status(auth.status).json({ error: auth.error })
    }

    const { instructorId } = auth
    const { style, status, search } = req.query

    const where = { instructorId }

    if (style) where.style = style
    if (status === 'ACTIVE') where.isActive = true
    if (status === 'INACTIVE') where.isActive = false
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    const classes = await prisma.yogaClass.findMany({
      where,
      include: {
        _count: { select: { sessions: true } },
        sessions: {
          where: { startsAt: { gte: new Date() } },
          orderBy: { startsAt: 'asc' },
          take: 1,
          select: {
            id: true,
            startsAt: true,
            bookedCount: true,
            capacity: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return res.status(200).json({
      classes: classes.map((item) => ({
        id: item.id,
        title: item.title,
        slug: item.slug,
        description: item.description,
        style: item.style,
        level: item.level,
        durationMin: item.durationMin,
        capacity: item.capacity,
        isActive: item.isActive,
        recurrenceRule: item.recurrenceRule,
        startTimeLocal: item.startTimeLocal,
        totalSessionsCount: item._count.sessions,
        nextSession: item.sessions[0] || null,
        propsNeeded: item.propsNeeded,
        benefits: item.benefits,
      })),
    })
  } catch (error) {
    console.error('Error in GET /api/instructor/classes:', error)
    return res.status(500).json({ error: 'Failed to fetch classes' })
  }
}

/** Express migration of POST /api/instructor/classes. */
export async function createInstructorClass(req, res) {
  try {
    const auth = await getInstructorApiAuth(req.dbUser)
    if (auth.error) {
      return res.status(auth.status).json({ error: auth.error })
    }

    const validated = createClassSchema.parse(req.body)
    const slug = `${validated.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`

    const newClass = await prisma.yogaClass.create({
      data: {
        title: validated.title,
        slug,
        description: validated.description,
        style: validated.style,
        level: validated.level,
        durationMin: validated.durationMin,
        capacity: validated.capacity,
        propsNeeded: validated.propsNeeded,
        benefits: validated.benefits,
        startTimeLocal: validated.startTimeLocal,
        recurrenceRule: validated.recurrenceRule,
        instructorId: auth.instructorId,
        timezone: auth.profile.timezone || 'Asia/Kolkata',
      },
    })

    return res.status(201).json({ success: true, class: newClass })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: error.issues[0]?.message || 'Validation error',
      })
    }
    console.error('Error in POST /api/instructor/classes:', error)
    return res.status(500).json({ error: 'Failed to create class' })
  }
}

export async function updateInstructorClass(req, res) {
  try {
    const auth = await getInstructorApiAuth(req.dbUser)
    if (auth.error) return res.status(auth.status).json({ error: auth.error })

    const partialSchema = createClassSchema.partial()
    const validated = partialSchema.parse(req.body)
    const transition = await prisma.yogaClass.updateMany({
      where: { id: req.params.id, instructorId: auth.instructorId },
      data: validated,
    })
    if (transition.count !== 1) {
      return res.status(404).json({ error: 'Class not found or not owned by you' })
    }
    const updated = await prisma.yogaClass.findUnique({ where: { id: req.params.id } })
    return res.status(200).json({ success: true, class: updated })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.issues[0]?.message || 'Validation error' })
    }
    console.error('PATCH instructor class error:', error)
    return res.status(500).json({ error: 'Failed to update class' })
  }
}

export async function archiveInstructorClass(req, res) {
  try {
    const auth = await getInstructorApiAuth(req.dbUser)
    if (auth.error) return res.status(auth.status).json({ error: auth.error })

    const transition = await prisma.yogaClass.updateMany({
      where: { id: req.params.id, instructorId: auth.instructorId },
      data: { isActive: false },
    })
    if (transition.count !== 1) {
      return res.status(404).json({ error: 'Class not found or not owned by you' })
    }
    return res.status(200).json({ success: true })
  } catch (error) {
    console.error('DELETE instructor class error:', error)
    return res.status(500).json({ error: 'Failed to archive class' })
  }
}
