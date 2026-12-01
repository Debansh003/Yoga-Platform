import { z } from 'zod'
import prisma from '../config/prisma.js'
import { encryptLimitations } from '../modules/onboarding/onboarding.crypto.js'
import { isValidIanaTimezone } from '../modules/onboarding/onboarding.schema.js'
import {
  DAY_OPTIONS,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  LIMITATION_OPTIONS,
  LOCALE_OPTIONS,
  STYLE_OPTIONS,
  TIME_OF_DAY_OPTIONS,
} from '../modules/onboarding/onboarding.config.js'

const updateMeSchema = z.strictObject({
  name: z.string().trim().min(1).max(120).optional(),
  timezone: z.string().trim().min(1).max(64).refine(isValidIanaTimezone, 'Invalid IANA timezone').optional(),
  locale: z.enum(LOCALE_OPTIONS.map((o) => o.id)).optional(),
  experienceLevel: z.enum(EXPERIENCE_OPTIONS.map((o) => o.id)).optional(),
  goals: z.array(z.enum(GOAL_OPTIONS.map((o) => o.id))).max(GOAL_OPTIONS.length).optional(),
  preferredStyles: z.array(z.enum(STYLE_OPTIONS.map((o) => o.id))).max(STYLE_OPTIONS.length).optional(),
  preferredTimes: z.array(z.enum(TIME_OF_DAY_OPTIONS.map((o) => o.id))).max(TIME_OF_DAY_OPTIONS.length).optional(),
  preferredDays: z.array(z.number().int().refine((d) => DAY_OPTIONS.some((o) => o.id === d))).max(7).optional(),
  weeklyGoal: z.number().int().min(1).max(7).optional(),
  phone: z.string().trim().min(7).max(20).regex(/^[+\d\s()-]+$/).nullable().optional(),
  marketingOptIn: z.boolean().optional(),
  whatsappOptIn: z.boolean().optional(),
  limitations: z
    .strictObject({
      categories: z.array(z.enum(LIMITATION_OPTIONS.map((o) => o.id))).max(LIMITATION_OPTIONS.length),
      otherText: z.string().trim().max(300).optional().default(''),
    })
    .nullable()
    .optional(),
})

export async function getMe(req, res) {
  const now = new Date()
  const { dbUser, authUser } = req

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
      phone: userWithSubscription.phone,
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
      preferredTimes: userWithSubscription.preferredTimes,
      preferredDays: userWithSubscription.preferredDays,
      weeklyGoal: userWithSubscription.weeklyGoal,
      hasLimitations: Boolean(userWithSubscription.injuries),
      onboardingCompleted: userWithSubscription.onboardingCompleted,
      marketingOptIn: userWithSubscription.marketingOptIn,
      whatsappOptIn: userWithSubscription.whatsappOptIn,
      hasActivePlan: Boolean(activeSub),
      planName: activeSub?.plan?.name || 'No Active Plan',
      creditsRemaining: activeSub ? activeSub.creditsRemaining : 0,
      emailVerified:
        Boolean(userWithSubscription.emailVerified) || Boolean(authUser.email_confirmed_at),
    },
    instructorApplication: userWithSubscription.instructorProfile
      ? {
          approvalStatus: userWithSubscription.instructorProfile.approvalStatus,
          isActive: userWithSubscription.instructorProfile.isActive,
        }
      : null,
  })
}

export async function updateMe(req, res) {
  const parsed = updateMeSchema.parse(req.body || {})
  const now = new Date()

  const data = {
    ...(parsed.name !== undefined ? { name: parsed.name } : {}),
    ...(parsed.timezone !== undefined ? { timezone: parsed.timezone } : {}),
    ...(parsed.locale !== undefined ? { locale: parsed.locale } : {}),
    ...(parsed.experienceLevel !== undefined ? { experienceLevel: parsed.experienceLevel } : {}),
    ...(parsed.goals !== undefined ? { goals: parsed.goals } : {}),
    ...(parsed.preferredStyles !== undefined ? { preferredStyles: parsed.preferredStyles } : {}),
    ...(parsed.preferredTimes !== undefined ? { preferredTimes: parsed.preferredTimes } : {}),
    ...(parsed.preferredDays !== undefined ? { preferredDays: parsed.preferredDays } : {}),
    ...(parsed.weeklyGoal !== undefined ? { weeklyGoal: parsed.weeklyGoal } : {}),
    ...(parsed.phone !== undefined ? { phone: parsed.phone, phoneVerified: null } : {}),
  }

  if (parsed.marketingOptIn !== undefined) {
    data.marketingOptIn = parsed.marketingOptIn
    data.marketingOptInAt = parsed.marketingOptIn ? now : null
  }
  if (parsed.whatsappOptIn !== undefined) {
    data.whatsappOptIn = parsed.whatsappOptIn
    data.whatsappOptInAt = parsed.whatsappOptIn ? now : null
  }
  if (parsed.limitations !== undefined) {
    data.injuries = parsed.limitations === null ? null : encryptLimitations(parsed.limitations)
  }

  const updated = await prisma.user.update({
    where: { id: req.dbUser.id },
    data,
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      timezone: true,
      locale: true,
      experienceLevel: true,
      goals: true,
      preferredStyles: true,
      preferredTimes: true,
      preferredDays: true,
      weeklyGoal: true,
      onboardingCompleted: true,
      marketingOptIn: true,
      whatsappOptIn: true,
      injuries: true,
    },
  })

  const { injuries, ...safeUser } = updated
  return res.status(200).json({
    success: true,
    user: {
      ...safeUser,
      hasLimitations: Boolean(injuries),
    },
  })
}
