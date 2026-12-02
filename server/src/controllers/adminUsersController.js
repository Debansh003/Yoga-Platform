import prisma from '../config/prisma.js'

export async function getAdminUsers(req, res) {
  try {
    const search = typeof req.query.search === 'string'
      ? req.query.search.trim()
      : (typeof req.query.q === 'string' ? req.query.q.trim() : '')
    const role = typeof req.query.role === 'string' ? req.query.role : 'ALL'
    const status = typeof req.query.status === 'string' ? req.query.status : 'ALL'
    if (req.query.page !== undefined) {
      const parsedPage = Number(req.query.page)
      if (!/^\d+$/.test(String(req.query.page)) || !Number.isInteger(parsedPage) || parsedPage < 1) {
        return res.status(400).json({ error: 'page must be a positive integer.' })
      }
    }
    if (req.query.limit !== undefined) {
      const parsedLimit = Number(req.query.limit)
      if (!/^\d+$/.test(String(req.query.limit)) || !Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
        return res.status(400).json({ error: 'limit must be an integer from 1 to 100.' })
      }
    }
    const page = req.query.page === undefined ? 1 : Number(req.query.page)
    const limit = req.query.limit === undefined ? 20 : Number(req.query.limit)

    if (role !== 'ALL' && !['STUDENT', 'INSTRUCTOR', 'ADMIN'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role filter.' })
    }
    if (status !== 'ALL' && !['ACTIVE', 'DELETED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid account-status filter.' })
    }

    const where = {}

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { id: { equals: search } },
      ]
    }
    if (role !== 'ALL') where.role = role
    if (status === 'ACTIVE') where.deletedAt = null
    if (status === 'DELETED') where.deletedAt = { not: null }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          instructorProfile: true,
          subscriptions: {
            include: { plan: true },
            take: 1,
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ])

    const formatted = users.map((user) => {
      const latestSubscription = user.subscriptions[0]
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        timezone: user.timezone,
        experienceLevel: user.experienceLevel || 'Not Set',
        planName: latestSubscription?.plan?.name || 'Free Trial',
        creditsRemaining: latestSubscription?.creditsRemaining ?? 5,
        status: latestSubscription?.status || 'ACTIVE',
        accountStatus: user.deletedAt ? 'DELETED' : 'ACTIVE',
        emailVerified: !!user.emailVerified,
        instructorStatus: user.instructorProfile?.approvalStatus || null,
        createdAt: user.createdAt.toISOString(),
      }
    })

    return res.status(200).json({
      users: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      currentAdminEmail: req.dbUser.email,
    })
  } catch (error) {
    console.error('Admin users query failed:', error)
    return res.status(500).json({ error: 'Unable to retrieve users.' })
  }
}

export async function getAdminUser(req, res) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        timezone: true,
        locale: true,
        image: true,
        createdAt: true,
        deletedAt: true,
        instructorProfile: {
          select: {
            id: true,
            approvalStatus: true,
            isActive: true,
            bio: true,
            specialties: true,
            certifications: true,
            yearsExperience: true,
            languages: true,
            timezone: true,
            photoUrl: true,
            introVideoUrl: true,
            socialLinks: true,
            isAcceptingNewClasses: true,
          },
        },
      },
    })
    if (!user) return res.status(404).json({ error: 'User not found.' })

    return res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: !!user.emailVerified,
        timezone: user.timezone,
        locale: user.locale,
        image: user.image,
        accountStatus: user.deletedAt ? 'DELETED' : 'ACTIVE',
        deletedAt: user.deletedAt,
        instructorProfile: user.instructorProfile,
        createdAt: user.createdAt,
      },
    })
  } catch (error) {
    console.error('GET /api/admin/users/:id error:', error)
    return res.status(500).json({ error: 'Unable to retrieve user.' })
  }
}

export async function updateAdminUserStatus(req, res) {
  try {
    if (!['ACTIVE', 'DELETED'].includes(req.body?.status)) {
      return res.status(400).json({ error: 'Status must be ACTIVE or DELETED.' })
    }
    if (req.params.id === req.dbUser.id) {
      return res.status(403).json({ error: 'Administrators cannot change their own account status.' })
    }

    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id: req.params.id } })
      if (!target) throw Object.assign(new Error('User not found.'), { statusCode: 404 })
      const deletedAt = req.body.status === 'DELETED' ? new Date() : null
      const updated = await tx.user.update({ where: { id: target.id }, data: { deletedAt } })
      let anonymizedCertificatesCount = 0
      if (req.body.status === 'DELETED') {
        const anonymized = await tx.certificate.updateMany({
          where: { userId: target.id },
          data: { holderName: 'Former Practitioner' },
        })
        anonymizedCertificatesCount = anonymized.count
      }
      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'admin.user_status_update',
          entity: 'User',
          entityId: target.id,
          metadata: {
            previousStatus: target.deletedAt ? 'DELETED' : 'ACTIVE',
            newStatus: req.body.status,
            targetEmail: target.email,
            ...(anonymizedCertificatesCount > 0 ? { anonymizedCertificatesCount } : {}),
          },
        },
      })
      return updated
    })

    return res.status(200).json({
      success: true,
      user: { id: result.id, accountStatus: result.deletedAt ? 'DELETED' : 'ACTIVE' },
    })
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
    console.error('PATCH /api/admin/users/:id/status error:', error)
    return res.status(500).json({ error: 'Unable to update account status.' })
  }
}
