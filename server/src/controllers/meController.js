import prisma from '../config/prisma.js'

export async function getMe(req, res) {
  try {
    const now = new Date()
    const { dbUser, authUser } = {
      dbUser: req.dbUser,
      authUser: req.authUser,
    }

    const userWithSubscription = await prisma.user.findUnique({
      where: { id: dbUser.id },
      include: {
        instructorProfile: true,
        subscriptions: {
          where: {
            status: { in: ['ACTIVE', 'TRIALING'] },
            currentPeriodEnd: { gt: now },
          },
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    })

    if (!userWithSubscription) {
      return res.status(404).json({ error: 'User not found' })
    }

    const activeSub = userWithSubscription.subscriptions[0]

    return res.status(200).json({
      user: {
        id: userWithSubscription.id,
        email: userWithSubscription.email,
        name: userWithSubscription.name,
        avatarUrl:
          userWithSubscription.image ||
          authUser.user_metadata?.avatar_url ||
          null,
        role: userWithSubscription.role,
        timezone: userWithSubscription.timezone,
        locale: userWithSubscription.locale,
        experienceLevel: userWithSubscription.experienceLevel,
        goals: userWithSubscription.goals,
        preferredStyles: userWithSubscription.preferredStyles,
        hasActivePlan: !!activeSub,
        planName: activeSub?.plan?.name || 'No Active Plan',
        creditsRemaining: activeSub?.creditsRemaining ?? 5,
        emailVerified:
          !!userWithSubscription.emailVerified || !!authUser.email_confirmed_at,
      },
      instructorApplication: userWithSubscription.instructorProfile
        ? {
            approvalStatus: userWithSubscription.instructorProfile.approvalStatus,
            isActive: userWithSubscription.instructorProfile.isActive,
          }
        : null,
    })
  } catch (error) {
    console.error('GET /api/me error:', error)
    return res.status(500).json({ error: 'Failed to load profile' })
  }
}

export async function updateMe(req, res) {
  try {
    const { name, timezone, locale, experienceLevel, goals, preferredStyles } =
      req.body || {}

    const updated = await prisma.user.update({
      where: { id: req.dbUser.id },
      data: {
        ...(name ? { name } : {}),
        ...(timezone ? { timezone } : {}),
        ...(locale ? { locale } : {}),
        ...(experienceLevel ? { experienceLevel } : {}),
        ...(goals ? { goals } : {}),
        ...(preferredStyles ? { preferredStyles } : {}),
      },
    })

    return res.status(200).json({ success: true, user: updated })
  } catch (error) {
    console.error('PATCH /api/me error:', error)
    return res.status(500).json({ error: 'Failed to update profile' })
  }
}
