import { BadRequestError, NotFoundError } from '../../lib/errors.js'
import {
  ONBOARDING_FLOW_VERSION,
  ONBOARDING_SETTINGS,
  ONBOARDING_SKIP_DEFAULTS,
  QUIZ_STEP_IDS,
  getOnboardingConfigPayload,
} from './onboarding.config.js'
import {
  decryptLimitations,
  encryptLimitations,
  hashTrialIdentifier,
} from './onboarding.crypto.js'
import {
  STEP_SCHEMAS,
  captureCodesSchema,
  completeOnboardingSchema,
  skipOnboardingSchema,
  submitOnboardingSchema,
  stepParamSchema,
} from './onboarding.schema.js'
import { computeUserState } from './onboarding.state.js'
import { onboardingRepository } from './onboarding.repository.js'

export class OnboardingService {
  constructor(dependencies = {}) {
    this.repository = dependencies.repository || onboardingRepository
    this.settings = { ...ONBOARDING_SETTINGS, ...(dependencies.settings || {}) }
  }

  getConfig() {
    return getOnboardingConfigPayload()
  }

  buildTrialIdentifiers({ authUser, user }) {
    const identifiers = []
    const email = authUser?.email || user?.email
    if (email) {
      identifiers.push({ type: 'email', hash: hashTrialIdentifier('email', email) })
    }
    if (user?.phoneVerified && user?.phone) {
      identifiers.push({ type: 'phone', hash: hashTrialIdentifier('phone', user.phone) })
    }
    return identifiers
  }

  async getUserState(userId, authUser) {
    // Apply any pending referral/gift codes once the email is verified
    if (authUser?.email_confirmed_at) {
      await this.repository.applyPendingCodesIfVerified(userId)
    }

    let context = await this.repository.findUserStateContext(userId)
    if (!context.user) {
      throw new NotFoundError('User account not found.')
    }

    // If user finished/skipped onboarding before verifying email, grant trial now on first verified state check
    if (
      authUser?.email_confirmed_at &&
      context.user.role === 'STUDENT' &&
      context.user.onboardingCompleted &&
      !context.user.trialStartedAt &&
      this.settings.enabled
    ) {
      const granted = await this.repository.ensureTrialForVerifiedCompletedUser({
        userId,
        trialIdentifiers: this.buildTrialIdentifiers({ authUser, user: context.user }),
        trialConfig: {
          slug: this.settings.trialPlanSlug,
          days: this.settings.trialDays,
          credits: this.settings.trialCredits,
        },
      })
      if (granted) {
        context = await this.repository.findUserStateContext(userId)
      }
    }

    const computed = computeUserState({
      user: context.user,
      authUser,
      progress: context.progress,
      subscription: context.subscription,
      bookingsCount: context.bookingsCount,
      welcomeDismissed: context.welcomeDismissed,
      featureFlags: {
        onboardingEnabled: this.settings.enabled,
        aiWelcomeEnabled: this.settings.aiWelcomeEnabled,
      },
    })

    return {
      ...computed,
      user: {
        id: context.user.id,
        name: context.user.name,
        email: context.user.email,
        role: context.user.role,
        locale: context.user.locale,
        timezone: context.user.timezone,
        experienceLevel: context.user.experienceLevel,
        goals: context.user.goals,
        preferredStyles: context.user.preferredStyles,
        preferredTimes: context.user.preferredTimes,
        preferredDays: context.user.preferredDays,
        weeklyGoal: context.user.weeklyGoal,
        hasLimitations: Boolean(context.user.injuries),
      },
    }
  }

  async getOnboardingDetails(userId, { includeLimitations = false } = {}) {
    const { user, progress } = await this.repository.findOnboardingDetails(userId)
    if (!user) {
      throw new NotFoundError('User account not found.')
    }

    let limitations = null
    if (includeLimitations && user.injuries) {
      limitations = decryptLimitations(user.injuries)
    }

    return {
      flowVersion: progress?.flowVersion || ONBOARDING_FLOW_VERSION,
      status: progress?.status || (user.onboardingCompleted ? 'COMPLETED' : 'IN_PROGRESS'),
      currentStep: progress?.currentStep || 'welcome',
      version: progress?.updatedAt?.toISOString() || null,
      startedAt: progress?.startedAt || null,
      completedAt: progress?.completedAt || null,
      skippedAt: progress?.skippedAt || null,
      answers: {
        experienceLevel: user.experienceLevel || null,
        goals: user.goals || [],
        hasLimitations: Boolean(user.injuries),
        limitations,
        preferredStyles: user.preferredStyles || [],
        preferredTimes: user.preferredTimes || [],
        preferredDays: user.preferredDays || [],
        weeklyGoal: user.weeklyGoal ?? 3,
        timezone: user.timezone || 'Asia/Kolkata',
        locale: user.locale || 'en',
      },
    }
  }

  async saveStep({ userId, rawStep, payload, ifMatchVersion }) {
    const stepId = stepParamSchema.parse(rawStep)
    const schema = STEP_SCHEMAS[stepId]
    const parsed = schema.parse(payload)
    const expectedVersion = ifMatchVersion || parsed.version || null

    let userPatch = {}
    if (stepId === 'experience') {
      userPatch = { experienceLevel: parsed.experienceLevel }
    } else if (stepId === 'goals') {
      userPatch = { goals: parsed.goals }
    } else if (stepId === 'limitations') {
      const encrypted = encryptLimitations({
        categories: parsed.categories,
        otherText: parsed.otherText,
      })
      userPatch = { injuries: encrypted }
    } else if (stepId === 'styles') {
      userPatch = { preferredStyles: parsed.preferredStyles }
    } else if (stepId === 'schedule') {
      userPatch = {
        preferredTimes: parsed.preferredTimes,
        preferredDays: parsed.preferredDays,
      }
    } else if (stepId === 'weekly_goal') {
      userPatch = { weeklyGoal: parsed.weeklyGoal }
    } else if (stepId === 'locale') {
      userPatch = { timezone: parsed.timezone, locale: parsed.locale }
    }

    const currentIdx = QUIZ_STEP_IDS.indexOf(stepId)
    const nextStep =
      currentIdx >= 0 && currentIdx < QUIZ_STEP_IDS.length - 1
        ? QUIZ_STEP_IDS[currentIdx + 1]
        : 'summary'

    const saved = await this.repository.saveStep({
      userId,
      stepId,
      userPatch,
      nextStep,
      expectedVersion,
      flowVersion: ONBOARDING_FLOW_VERSION,
    })

    return {
      stepId,
      nextStep,
      version: saved.progress.updatedAt.toISOString(),
      status: saved.progress.status,
      hasLimitations: Boolean(saved.user.injuries),
    }
  }

  async completeOnboarding({ userId, authUser, payload, ifMatchVersion }) {
    const parsed = completeOnboardingSchema.parse(payload || {})
    const expectedVersion = ifMatchVersion || parsed.version || null
    const details = await this.repository.findOnboardingDetails(userId)
    if (!details.user) {
      throw new NotFoundError('User account not found.')
    }

    if (!details.user.experienceLevel) {
      throw new BadRequestError(
        'Please choose your experience level before finishing onboarding.',
        'ONBOARDING_REQUIRED_STEP_MISSING',
      )
    }

    const emailVerified = Boolean(authUser?.email_confirmed_at || details.user.emailVerified)
    const trialIdentifiers = emailVerified
      ? this.buildTrialIdentifiers({ authUser, user: details.user })
      : []

    const result = await this.repository.completeOrSkip({
      userId,
      mode: 'complete',
      flowVersion: ONBOARDING_FLOW_VERSION,
      defaultPatch: {
        weeklyGoal: details.user.weeklyGoal ?? 3,
      },
      emailVerified,
      trialIdentifiers,
      trialConfig: {
        slug: this.settings.trialPlanSlug,
        days: this.settings.trialDays,
        credits: this.settings.trialCredits,
      },
      aiWelcomeEnabled: this.settings.aiWelcomeEnabled,
      expectedVersion,
    })

    if (emailVerified) {
      await this.repository.applyPendingCodesIfVerified(userId)
    }

    return {
      status: result.progress.status,
      alreadyCompleted: result.alreadyProcessed,
      trialStarted: result.trialStarted,
      trialBlocked: result.trialBlocked,
      creditsRemaining: result.trialSubscription?.creditsRemaining ?? null,
      trialEndsAt: result.trialSubscription?.trialEndsAt || null,
      redirectTo: emailVerified ? '/welcome' : '/verify-email',
    }
  }

  async submitOnboarding({ userId, authUser, payload, ifMatchVersion }) {
    const parsed = submitOnboardingSchema.parse(payload || {})
    const expectedVersion = ifMatchVersion || parsed.version || null
    const details = await this.repository.findOnboardingDetails(userId)
    if (!details.user) {
      throw new NotFoundError('User account not found.')
    }

    const emailVerified = Boolean(authUser?.email_confirmed_at || details.user.emailVerified)
    const trialIdentifiers = emailVerified
      ? this.buildTrialIdentifiers({ authUser, user: details.user })
      : []
    const answerPatch = {
      experienceLevel: parsed.experienceLevel,
      goals: parsed.goals,
      injuries: encryptLimitations(parsed.limitations),
      preferredStyles: parsed.preferredStyles,
      preferredTimes: parsed.preferredTimes,
      preferredDays: parsed.preferredDays,
      weeklyGoal: parsed.weeklyGoal,
      timezone: parsed.timezone,
      locale: parsed.locale,
    }

    const result = await this.repository.completeOrSkip({
      userId,
      mode: 'complete',
      flowVersion: ONBOARDING_FLOW_VERSION,
      defaultPatch: {},
      answerPatch,
      completedStepIds: QUIZ_STEP_IDS,
      emailVerified,
      trialIdentifiers,
      trialConfig: {
        slug: this.settings.trialPlanSlug,
        days: this.settings.trialDays,
        credits: this.settings.trialCredits,
      },
      aiWelcomeEnabled: this.settings.aiWelcomeEnabled,
      expectedVersion,
    })

    if (!result) {
      throw new NotFoundError('User account not found.')
    }
    if (emailVerified) {
      await this.repository.applyPendingCodesIfVerified(userId)
    }

    return {
      status: result.progress.status,
      alreadyCompleted: result.alreadyProcessed,
      trialStarted: result.trialStarted,
      trialBlocked: result.trialBlocked,
      creditsRemaining: result.trialSubscription?.creditsRemaining ?? null,
      trialEndsAt: result.trialSubscription?.trialEndsAt || null,
      redirectTo: emailVerified ? '/welcome' : '/verify-email',
    }
  }

  async skipOnboarding({ userId, authUser, payload, ifMatchVersion }) {
    const parsed = skipOnboardingSchema.parse(payload || {})
    const expectedVersion = ifMatchVersion || parsed.version || null
    const details = await this.repository.findOnboardingDetails(userId)
    if (!details.user) {
      throw new NotFoundError('User account not found.')
    }

    const emailVerified = Boolean(authUser?.email_confirmed_at || details.user.emailVerified)
    const trialIdentifiers = emailVerified
      ? this.buildTrialIdentifiers({ authUser, user: details.user })
      : []

    const defaultPatch = {
      experienceLevel: details.user.experienceLevel || ONBOARDING_SKIP_DEFAULTS.experienceLevel,
      preferredStyles:
        details.user.preferredStyles?.length > 0
          ? details.user.preferredStyles
          : ONBOARDING_SKIP_DEFAULTS.preferredStyles,
      goals: details.user.goals?.length > 0 ? details.user.goals : ONBOARDING_SKIP_DEFAULTS.goals,
      weeklyGoal: details.user.weeklyGoal ?? ONBOARDING_SKIP_DEFAULTS.weeklyGoal,
    }

    const result = await this.repository.completeOrSkip({
      userId,
      mode: 'skip',
      flowVersion: ONBOARDING_FLOW_VERSION,
      defaultPatch,
      emailVerified,
      trialIdentifiers,
      trialConfig: {
        slug: this.settings.trialPlanSlug,
        days: this.settings.trialDays,
        credits: this.settings.trialCredits,
      },
      aiWelcomeEnabled: false,
      expectedVersion,
    })

    if (emailVerified) {
      await this.repository.applyPendingCodesIfVerified(userId)
    }

    return {
      status: result.progress.status,
      alreadySkipped: result.alreadyProcessed,
      trialStarted: result.trialStarted,
      trialBlocked: result.trialBlocked,
      creditsRemaining: result.trialSubscription?.creditsRemaining ?? null,
      redirectTo: emailVerified ? '/welcome' : '/verify-email',
    }
  }

  async restartOnboarding(userId) {
    const progress = await this.repository.restartOnboarding(userId, ONBOARDING_FLOW_VERSION)
    return {
      status: progress.status,
      currentStep: progress.currentStep,
      version: progress.updatedAt.toISOString(),
      redirectTo: '/onboarding',
    }
  }

  async dismissChecklist(userId) {
    return this.repository.dismissChecklist(userId)
  }

  async dismissWelcome(userId) {
    return this.repository.dismissWelcome(userId)
  }

  async eraseLimitations(userId) {
    await this.repository.eraseLimitations(userId)
    return { erased: true }
  }

  async captureCodes(userId, authUser, body) {
    const parsed = captureCodesSchema.parse(body)
    await this.repository.savePendingCodes(userId, parsed)
    if (authUser?.email_confirmed_at) {
      const applied = await this.repository.applyPendingCodesIfVerified(userId)
      return { saved: true, ...applied }
    }
    return { saved: true, appliedReferral: false, appliedGift: false }
  }

  async buildUserExport(userId) {
    const data = await this.repository.findExportData(userId)
    if (!data.user) {
      throw new NotFoundError('User account not found.')
    }

    const limitations = data.user.injuries ? decryptLimitations(data.user.injuries) : null
    const safeUser = { ...data.user }
    delete safeUser.injuries

    return {
      exportedAt: new Date().toISOString(),
      user: {
        ...safeUser,
        limitations,
      },
      onboardingProgress: data.onboardingProgress,
      subscriptions: data.subscriptions,
      bookings: data.bookings,
      attendances: data.attendances,
      journalEntries: data.journalEntries,
      activationEvents: data.activationEvents,
      certificates: data.certificates || [],
    }
  }
}

export const onboardingService = new OnboardingService()
