import prisma from '../config/prisma.js'

const STYLES = ['HATHA', 'VINYASA', 'YIN', 'ASHTANGA', 'POWER', 'PRENATAL', 'MEDITATION', 'BREATHWORK']
const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS']
const LOCALES = ['en', 'hi', 'pa']

export async function getAdminClasses(req, res) {
  try {
    const classes = await prisma.yogaClass.findMany({
      include: {
        instructor: { include: { user: { select: { id: true, name: true, email: true } } } },
        _count: { select: { sessions: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    return res.status(200).json({ classes })
  } catch (error) {
    console.error('GET /api/admin/classes error:', error)
    return res.status(500).json({ error: 'Unable to retrieve classes.' })
  }
}

export async function createAdminClass(req, res) {
  try {
    const body = req.body || {}
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : ''
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    const durationMin = Number(body.durationMin)
    const capacity = Number(body.capacity)

    if (!title || title.length > 150 || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !description) {
      return res.status(400).json({ error: 'Title, slug, and description are required and invalid values were rejected.' })
    }
    if (!STYLES.includes(body.style) || !LEVELS.includes(body.level) || !LOCALES.includes(body.language || 'en')) {
      return res.status(400).json({ error: 'Invalid class style, level, or language.' })
    }
    if (!Number.isInteger(durationMin) || durationMin < 5 || durationMin > 360 || !Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
      return res.status(400).json({ error: 'Duration and capacity are outside allowed ranges.' })
    }
    if (typeof body.instructorId !== 'string' || !body.instructorId) {
      return res.status(400).json({ error: 'An instructor is required.' })
    }

    const instructor = await prisma.instructorProfile.findUnique({
      where: { id: body.instructorId },
      include: { user: { select: { role: true } } },
    })
    if (!instructor || instructor.user.role !== 'INSTRUCTOR' || instructor.approvalStatus !== 'APPROVED' || !instructor.isActive) {
      return res.status(400).json({ error: 'Instructor must be approved and active.' })
    }

    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.yogaClass.create({
        data: {
          title,
          slug,
          description,
          style: body.style,
          level: body.level,
          durationMin,
          capacity,
          language: body.language || 'en',
          thumbnailUrl: body.thumbnailUrl || null,
          propsNeeded: Array.isArray(body.propsNeeded) ? body.propsNeeded.slice(0, 20).map(String) : [],
          benefits: Array.isArray(body.benefits) ? body.benefits.slice(0, 20).map(String) : [],
          instructorId: instructor.id,
          recurrenceRule: typeof body.recurrenceRule === 'string' ? body.recurrenceRule : null,
          startTimeLocal: typeof body.startTimeLocal === 'string' ? body.startTimeLocal : null,
          timezone: typeof body.timezone === 'string' ? body.timezone : 'Asia/Kolkata',
          isActive: body.isActive !== false,
        },
      })
      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'admin.class_create',
          entity: 'YogaClass',
          entityId: created.id,
          metadata: { title: created.title, instructorId: instructor.id },
        },
      })
      return created
    })

    return res.status(201).json({ success: true, class: result })
  } catch (error) {
    if (error?.code === 'P2002') return res.status(409).json({ error: 'A class with this slug already exists.' })
    console.error('POST /api/admin/classes error:', error)
    return res.status(500).json({ error: 'Unable to create class.' })
  }
}

export async function updateAdminClassStatus(req, res) {
  try {
    if (typeof req.body?.isActive !== 'boolean') {
      return res.status(400).json({ error: 'isActive must be a boolean.' })
    }
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.yogaClass.findUnique({ where: { id: req.params.id } })
      if (!existing) throw Object.assign(new Error('Class not found.'), { statusCode: 404 })
      if (existing.isActive === req.body.isActive) throw Object.assign(new Error('Class already has the requested status.'), { statusCode: 409 })

      const updated = await tx.yogaClass.update({
        where: { id: existing.id },
        data: { isActive: req.body.isActive },
      })
      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'admin.class_status_update',
          entity: 'YogaClass',
          entityId: existing.id,
          metadata: { previousStatus: existing.isActive ? 'ACTIVE' : 'INACTIVE', newStatus: updated.isActive ? 'ACTIVE' : 'INACTIVE' },
        },
      })
      return updated
    })
    return res.status(200).json({ success: true, class: result })
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
    console.error('PATCH /api/admin/classes/:id error:', error)
    return res.status(500).json({ error: 'Unable to update class.' })
  }
}
