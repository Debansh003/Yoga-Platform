import prisma from '../../config/prisma.js'
import { ConflictError } from '../../lib/errors.js'

export class OnboardingRepository {
  constructor(db = prisma) {
    this.db = db
  }

  async findUserStateContext(userId) {
    const [user, progress, subscription, bookingsCount, welcomeDismissedEvent] = await Promise.all([
      this.db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          timezone: true,
          locale: true,
          emailVerified: true,
          phone: true,
          phoneVerified: true,
          experienceLevel: true,
          goals: true,
          preferredStyles: true,
          preferredTimes: true,
          preferredDays: true,
          weeklyGoal: true,
          injuries: true,
          onboardingCompleted: true,
          trialStartedAt: true,
          trialEndsAt: true,
          firstBookingAt: true,
          welcomeDismissedAt: true,
          checklistDismissedAt: true,
          marketingOptIn: true,
          marketingOptInAt: true,
          whatsappOptIn: true,
          whatsappOptInAt: true,
          referralCode: true,
          pendingReferralCode: true,
          pendingGiftCode: true,
        },
      }),
      this.db.onboardingProgress.findUnique({
        where: { userId },
      }),
      this.db.subscription.findFirst({
        where: {
          userId,
          status: { in: ['ACTIVE', 'TRIALING', 'PAUSED', 'PAST_DUE'] },
        },
        include: { plan: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.db.booking.count({
        where: {
          userId,
          status: { in: ['BOOKED', 'COMPLETED'] },
        },
      }),
      this.db.activationEvent.findUnique({
        where: {
          userId_type_dedupeKey: {
            userId,
            type: 'welcome_dismissed',
            dedupeKey: 'once',
          },
        },
        select: { id: true },
      }),
    ])

    return {
      user,
      progress,
      subscription,
      bookingsCount,
      welcomeDismissed: Boolean(user?.welcomeDismissedAt || welcomeDismissedEvent),
    }
  }

  async findOnboardingDetails(userId) {
    const [user, progress] = await Promise.all([
      this.db.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          emailVerified: true,
          phone: true,
          phoneVerified: true,
          timezone: true,
          locale: true,
          experienceLevel: true,
          goals: true,
          preferredStyles: true,
          preferredTimes: true,
          preferredDays: true,
          weeklyGoal: true,
          injuries: true,
          onboardingCompleted: true,
          trialStartedAt: true,
        },
      }),
      this.db.onboardingProgress.findUnique({
        where: { userId },
      }),
    ])
    return { user, progress }
  }

  async grantTrialSubscriptionTx(tx, { user, trialIdentifiers, trialConfig, source }) {
    const now = new Date()
    const hasPriorTrialHistory =
      Boolean(user.trialStartedAt) ||
      user.subscriptions.some(
        (sub) => sub.plan?.type === 'TRIAL' || sub.status === 'TRIALING' || Boolean(sub.trialEndsAt),
      )

    const hasActivePaidSub = user.subscriptions.some(
      (sub) =>
        sub.status === 'ACTIVE' &&
        sub.plan?.type !== 'TRIAL' &&
        (sub.plan?.priceInr ?? 0) > 0 &&
        new Date(sub.currentPeriodEnd) > now,
    )

    const hashesToClaim = (trialIdentifiers || []).filter((item) => Boolean(item?.hash))
    const conflictingClaim =
      hashesToClaim.length > 0
        ? await tx.trialClaim.findFirst({
            where: { identifierHash: { in: hashesToClaim.map((item) => item.hash) } },
          })
        : null

    const trialBlocked = hasPriorTrialHistory || Boolean(conflictingClaim)
    if (trialBlocked || hasActivePaidSub) {
      return { trialStarted: false, trialBlocked, trialSubscription: null, trialEndsAt: null, now }
    }

    let trialPlan = await tx.plan.findFirst({
      where: { OR: [{ slug: trialConfig.slug }, { type: 'TRIAL', isActive: true }] },
      orderBy: { createdAt: 'asc' },
    })
    if (!trialPlan) {
      trialPlan = await tx.plan.create({
        data: {
          slug: trialConfig.slug,
          name: `${trialConfig.days}-Day Free Trial`,
          description: 'Explore live yoga sessions with complimentary trial credits.',
          type: 'TRIAL',
          interval: 'NONE',
          priceInr: 0,
          credits: trialConfig.credits,
          trialDays: trialConfig.days,
          recordingAccessDays: 7,
          features: [
            `${trialConfig.credits} live class credits`,
            `${trialConfig.days} days full schedule access`,
            'No card required',
          ],
          isActive: true,
        },
      })
    }

    const trialEndsAt = new Date(now.getTime() + trialConfig.days * 24 * 60 * 60 * 1000)
    const creditsToGrant = trialPlan.credits ?? trialConfig.credits

    for (const item of hashesToClaim) {
      await tx.trialClaim.create({
        data: { identifierHash: item.hash, identifierType: item.type, userId: user.id },
      })
    }

    const existingSub = user.subscriptions[0]
    const subData = {
      planId: trialPlan.id,
      status: 'TRIALING',
      currentPeriodStart: now,
      currentPeriodEnd: trialEndsAt,
      trialEndsAt,
      creditsRemaining: creditsToGrant,
      cancelAtPeriodEnd: false,
      failedPaymentCount: 0,
    }
    const trialSubscription = existingSub
      ? await tx.subscription.update({ where: { id: existingSub.id }, data: subData, include: { plan: true } })
      : await tx.subscription.create({ data: { userId: user.id, ...subData }, include: { plan: true } })

    await tx.creditLedger.create({
      data: {
        userId: user.id,
        subscriptionId: trialSubscription.id,
        delta: creditsToGrant,
        balanceAfter: creditsToGrant,
        reason: 'GIFT',
        note: `${trialConfig.days}-day free trial credits`,
      },
    })

    await tx.subscriptionEvent.create({
      data: {
        subscriptionId: trialSubscription.id,
        userId: user.id,
        type: 'TRIAL_STARTED',
        toPlanId: trialPlan.id,
        metadata: { source },
      },
    })

    await tx.activationEvent.upsert({
      where: { userId_type_dedupeKey: { userId: user.id, type: 'trial_started', dedupeKey: 'once' } },
      update: {},
      create: {
        userId: user.id,
        type: 'trial_started',
        dedupeKey: 'once',
        metadata: { credits: creditsToGrant, days: trialConfig.days },
      },
    })

    return { trialStarted: true, trialBlocked: false, trialSubscription, trialEndsAt, now }
  }

  async ensureTrialForVerifiedCompletedUser({ userId, trialIdentifiers, trialConfig }) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`onboarding:${userId}`}, 0))`
      const user = await tx.user.findUnique({
        where: { id: userId },
        include: {
          subscriptions: {
            include: { plan: true },
            orderBy: { createdAt: 'desc' },
          },
        },
      })
      if (!user || !user.onboardingCompleted || user.trialStartedAt) return false

      const grant = await this.grantTrialSubscriptionTx(tx, {
        user,
        trialIdentifiers,
        trialConfig,
        source: 'post_verification',
      })
      if (!grant.trialStarted) return false

      await tx.user.update({
        where: { id: userId },
        data: { trialStartedAt: grant.now, trialEndsAt: grant.trialEndsAt },
      })
      return true
    }, { maxWait: 5_000, timeout: 20_000 })
  }

  async saveStep({ userId, stepId, userPatch, nextStep, expectedVersion, flowVersion }) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`onboarding:${userId}`}, 0))`

      const existing = await tx.onboardingProgress.findUnique({
        where: { userId },
      })

      if (expectedVersion) {
        const currentVersion = existing?.updatedAt?.toISOString() || null
        if (currentVersion && currentVersion !== expectedVersion) {
          throw new ConflictError(
            'Your onboarding answers were updated in another tab or device. Please reload the latest step.',
            'STALE_ONBOARDING_WRITE',
          )
        }
      }

      if (!existing) {
        await tx.activationEvent.upsert({
          where: {
            userId_type_dedupeKey: {
              userId,
              type: 'onboarding_started',
              dedupeKey: 'once',
            },
          },
          update: {},
          create: {
            userId,
            type: 'onboarding_started',
            dedupeKey: 'once',
            metadata: { flowVersion },
          },
        })
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: userPatch,
        select: {
          id: true,
          email: true,
          emailVerified: true,
          phone: true,
          phoneVerified: true,
          timezone: true,
          locale: true,
          experienceLevel: true,
          goals: true,
          preferredStyles: true,
          preferredTimes: true,
          preferredDays: true,
          weeklyGoal: true,
          injuries: true,
          onboardingCompleted: true,
          trialStartedAt: true,
        },
      })

      const progress = await tx.onboardingProgress.upsert({
        where: { userId },
        update: {
          currentStep: nextStep,
          flowVersion,
          ...(existing?.status === 'SKIPPED' ? { status: 'IN_PROGRESS', skippedAt: null } : {}),
        },
        create: {
          userId,
          flowVersion,
          status: 'IN_PROGRESS',
          currentStep: nextStep,
        },
      })

      await tx.activationEvent.upsert({
        where: {
          userId_type_dedupeKey: {
            userId,
            type: 'onboarding_step_completed',
            dedupeKey: stepId,
          },
        },
        update: {
          metadata: { stepId, flowVersion },
        },
        create: {
          userId,
          type: 'onboarding_step_completed',
          dedupeKey: stepId,
          metadata: { stepId, flowVersion },
        },
      })

      return { user: updatedUser, progress }
    }, { maxWait: 5_000, timeout: 15_000 })
  }

  async completeOrSkip({
    userId,
    mode,
    flowVersion,
    defaultPatch,
    answerPatch,
    completedStepIds = [],
    emailVerified,
    trialIdentifiers,
    trialConfig,
    aiWelcomeEnabled,
    expectedVersion,
  }) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`onboarding:${userId}`}, 0))`

      const [user, existingProgress] = await Promise.all([
        tx.user.findUnique({
          where: { id: userId },
          include: {
            subscriptions: {
              include: { plan: true },
              orderBy: { createdAt: 'desc' },
            },
          },
        }),
        tx.onboardingProgress.findUnique({ where: { userId } }),
      ])

      if (!user) return null

      const targetStatus = mode === 'skip' ? 'SKIPPED' : 'COMPLETED'
      if (existingProgress?.status === targetStatus && user.onboardingCompleted) {
        const activeTrial = user.subscriptions.find(
          (sub) => sub.status === 'TRIALING' && new Date(sub.currentPeriodEnd) > new Date(),
        )
        return {
          alreadyProcessed: true,
          progress: existingProgress,
          user,
          trialStarted: false,
          trialBlocked: false,
          trialSubscription: activeTrial || null,
        }
      }

      if (expectedVersion && existingProgress?.updatedAt) {
        if (existingProgress.updatedAt.toISOString() !== expectedVersion) {
          throw new ConflictError(
            'Your onboarding answers were updated elsewhere. Refreshing latest state.',
            'STALE_ONBOARDING_WRITE',
          )
        }
      }

      const now = new Date()
      if (!existingProgress) {
        await tx.activationEvent.upsert({
          where: {
            userId_type_dedupeKey: {
              userId,
              type: 'onboarding_started',
              dedupeKey: 'once',
            },
          },
          update: {},
          create: {
            userId,
            type: 'onboarding_started',
            dedupeKey: 'once',
            metadata: { flowVersion },
          },
        })
      }

      const userUpdateData = {
        ...(defaultPatch || {}),
        ...(answerPatch || {}),
        onboardingCompleted: true,
      }

      let trialSubscription = null
      let trialStarted = false
      let trialBlocked = false

      if (emailVerified) {
        const grant = await this.grantTrialSubscriptionTx(tx, {
          user,
          trialIdentifiers,
          trialConfig,
          source: mode === 'skip' ? 'onboarding_skip' : 'onboarding_complete',
        })
        trialSubscription = grant.trialSubscription
        trialStarted = grant.trialStarted
        trialBlocked = grant.trialBlocked
        if (grant.trialStarted) {
          userUpdateData.trialStartedAt = grant.now
          userUpdateData.trialEndsAt = grant.trialEndsAt
        }
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: userUpdateData,
      })

      const progress = await tx.onboardingProgress.upsert({
        where: { userId },
        update: {
          flowVersion,
          status: targetStatus,
          currentStep: mode === 'skip' ? existingProgress?.currentStep || 'welcome' : 'summary',
          ...(mode === 'skip' ? { skippedAt: now } : { completedAt: now }),
        },
        create: {
          userId,
          flowVersion,
          status: targetStatus,
          currentStep: mode === 'skip' ? 'welcome' : 'summary',
          ...(mode === 'skip' ? { skippedAt: now } : { completedAt: now }),
        },
      })

      for (const stepId of completedStepIds) {
        await tx.activationEvent.upsert({
          where: {
            userId_type_dedupeKey: {
              userId,
              type: 'onboarding_step_completed',
              dedupeKey: stepId,
            },
          },
          update: { metadata: { stepId, flowVersion } },
          create: {
            userId,
            type: 'onboarding_step_completed',
            dedupeKey: stepId,
            metadata: { stepId, flowVersion },
          },
        })
      }

      const eventType = mode === 'skip' ? 'onboarding_skipped' : 'onboarding_completed'
      const durationSec = existingProgress?.startedAt
        ? Math.max(0, Math.round((now.getTime() - new Date(existingProgress.startedAt).getTime()) / 1000))
        : 0

      await tx.activationEvent.upsert({
        where: {
          userId_type_dedupeKey: {
            userId,
            type: eventType,
            dedupeKey: 'once',
          },
        },
        update: {},
        create: {
          userId,
          type: eventType,
          dedupeKey: 'once',
          metadata: { flowVersion, durationSec },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: mode === 'skip' ? 'onboarding.skipped' : 'onboarding.completed',
          entity: 'User',
          entityId: userId,
          metadata: {
            flowVersion,
            trialStarted,
            trialBlocked,
          },
        },
      })

      await tx.outboxJob.create({
        data: {
          type: 'onboarding.welcome',
          payload: {
            userId,
            locale: updatedUser.locale,
            trialStarted,
          },
        },
      })

      if (aiWelcomeEnabled && mode === 'complete') {
        await tx.outboxJob.create({
          data: {
            type: 'onboarding.ai_welcome',
            payload: {
              userId,
              experienceLevel: updatedUser.experienceLevel,
              goals: updatedUser.goals,
              preferredStyles: updatedUser.preferredStyles,
              preferredTimes: updatedUser.preferredTimes,
              locale: updatedUser.locale,
            },
          },
        })
      }

      return {
        alreadyProcessed: false,
        progress,
        user: updatedUser,
        trialStarted,
        trialBlocked,
        trialSubscription,
      }
    }, { maxWait: 5_000, timeout: 20_000 })
  }

  async restartOnboarding(userId, flowVersion) {
    return this.db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { onboardingCompleted: false },
      })

      return tx.onboardingProgress.upsert({
        where: { userId },
        update: {
          flowVersion,
          status: 'IN_PROGRESS',
          currentStep: 'experience',
          completedAt: null,
          skippedAt: null,
        },
        create: {
          userId,
          flowVersion,
          status: 'IN_PROGRESS',
          currentStep: 'experience',
        },
      })
    })
  }

  async dismissChecklist(userId) {
    const now = new Date()
    return this.db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { checklistDismissedAt: now },
      })
      await tx.activationEvent.upsert({
        where: {
          userId_type_dedupeKey: {
            userId,
            type: 'checklist_dismissed',
            dedupeKey: 'once',
          },
        },
        update: {},
        create: {
          userId,
          type: 'checklist_dismissed',
          dedupeKey: 'once',
        },
      })
      return { checklistDismissedAt: now }
    })
  }

  async dismissWelcome(userId) {
    const now = new Date()
    return this.db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { welcomeDismissedAt: now },
      })
      await tx.activationEvent.upsert({
        where: {
          userId_type_dedupeKey: {
            userId,
            type: 'welcome_dismissed',
            dedupeKey: 'once',
          },
        },
        update: {},
        create: {
          userId,
          type: 'welcome_dismissed',
          dedupeKey: 'once',
        },
      })
      return { welcomeDismissedAt: now }
    })
  }

  async eraseLimitations(userId) {
    return this.db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { injuries: null },
      })
      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'user.limitations_erased',
          entity: 'User',
          entityId: userId,
        },
      })
    })
  }

  async savePendingCodes(userId, { referralCode, giftCode }) {
    return this.db.user.update({
      where: { id: userId },
      data: {
        ...(referralCode ? { pendingReferralCode: referralCode } : {}),
        ...(giftCode ? { pendingGiftCode: giftCode } : {}),
      },
      select: {
        id: true,
        pendingReferralCode: true,
        pendingGiftCode: true,
      },
    })
  }

  async applyPendingCodesIfVerified(userId) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`codes:${userId}`}, 0))`

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          emailVerified: true,
          pendingReferralCode: true,
          pendingGiftCode: true,
        },
      })
      if (!user || !user.emailVerified) return { appliedReferral: false, appliedGift: false }
      if (!user.pendingReferralCode && !user.pendingGiftCode) {
        return { appliedReferral: false, appliedGift: false }
      }

      let appliedReferral = false
      let appliedGift = false
      const now = new Date()

      if (user.pendingReferralCode) {
        const referrer = await tx.user.findUnique({
          where: { referralCode: user.pendingReferralCode },
          select: { id: true },
        })
        const existingReferral = await tx.referral.findUnique({
          where: { refereeId: userId },
        })
        if (referrer && referrer.id !== userId && !existingReferral) {
          await tx.referral.create({
            data: {
              referrerId: referrer.id,
              refereeId: userId,
              status: 'QUALIFIED',
              rewardCredits: 1,
            },
          })
          appliedReferral = true
        }
      }

      if (user.pendingGiftCode) {
        const gift = await tx.giftCard.findUnique({
          where: { code: user.pendingGiftCode },
          include: { plan: true },
        })
        if (gift && gift.status === 'PURCHASED' && new Date(gift.expiresAt) > now) {
          await tx.giftCard.update({
            where: { id: gift.id },
            data: {
              status: 'REDEEMED',
              redeemedById: userId,
              redeemedAt: now,
            },
          })

          const validityDays = gift.plan.validityDays || gift.plan.trialDays || 30
          const periodEnd = new Date(now.getTime() + validityDays * 24 * 60 * 60 * 1000)
          const existingSub = await tx.subscription.findFirst({
            where: { userId },
            orderBy: { createdAt: 'desc' },
          })
          const credits = gift.plan.credits ?? null
          const subData = {
            planId: gift.planId,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            creditsRemaining: credits,
            cancelAtPeriodEnd: false,
            failedPaymentCount: 0,
          }
          const sub = existingSub
            ? await tx.subscription.update({ where: { id: existingSub.id }, data: subData })
            : await tx.subscription.create({ data: { userId, ...subData } })

          if (credits !== null && credits > 0) {
            await tx.creditLedger.create({
              data: {
                userId,
                subscriptionId: sub.id,
                delta: credits,
                balanceAfter: credits,
                reason: 'GIFT',
                note: `Gift card redeemed: ${gift.code}`,
              },
            })
          }
          appliedGift = true
        }
      }

      await tx.user.update({
        where: { id: userId },
        data: {
          pendingReferralCode: null,
          pendingGiftCode: null,
        },
      })

      return { appliedReferral, appliedGift }
    })
  }

  async findExportData(userId) {
    const [
      user,
      onboardingProgress,
      subscriptions,
      bookings,
      attendances,
      journalEntries,
      activationEvents,
      certificates,
    ] = await Promise.all([
        this.db.user.findUnique({
          where: { id: userId },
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
            injuries: true,
            onboardingCompleted: true,
            marketingOptIn: true,
            marketingOptInAt: true,
            whatsappOptIn: true,
            whatsappOptInAt: true,
            createdAt: true,
          },
        }),
        this.db.onboardingProgress.findUnique({ where: { userId } }),
        this.db.subscription.findMany({
          where: { userId },
          include: { plan: { select: { name: true, slug: true, type: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        this.db.booking.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        }),
        this.db.attendance.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        }),
        this.db.journalEntry.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        }),
        this.db.activationEvent.findMany({
          where: { userId },
          orderBy: { createdAt: 'asc' },
        }),
        this.db.certificate.findMany({
          where: { userId },
          select: {
            id: true,
            code: true,
            title: true,
            holderName: true,
            description: true,
            locale: true,
            status: true,
            renderStatus: true,
            metrics: true,
            issuedAt: true,
            revokedAt: true,
            milestone: { select: { key: true, name: true, type: true, threshold: true } },
          },
          orderBy: { issuedAt: 'desc' },
        }),
      ])

    return {
      user,
      onboardingProgress,
      subscriptions,
      bookings,
      attendances,
      journalEntries,
      activationEvents,
      certificates,
    }
  }
}

export const onboardingRepository = new OnboardingRepository()
