import assert from 'node:assert/strict'
import test from 'node:test'
import { OnboardingService } from './onboarding.service.js'
import { encryptLimitations } from './onboarding.crypto.js'
import { bookSession } from '../../controllers/sessionBookingController.js'

test('getOnboardingDetails masks limitations unless explicitly requested', async () => {
  const encrypted = encryptLimitations({ categories: ['back'], otherText: 'Sciatica' })
  const service = new OnboardingService({
    repository: {
      findOnboardingDetails: async () => ({
        user: {
          id: 'u1',
          timezone: 'Asia/Kolkata',
          locale: 'en',
          experienceLevel: 'BEGINNER',
          goals: ['flexibility'],
          preferredStyles: ['HATHA'],
          preferredTimes: ['morning'],
          preferredDays: [1, 3],
          weeklyGoal: 3,
          injuries: encrypted,
          onboardingCompleted: false,
        },
        progress: {
          flowVersion: 1,
          status: 'IN_PROGRESS',
          currentStep: 'styles',
          updatedAt: new Date('2026-12-01T00:00:00Z'),
          startedAt: new Date('2026-12-01T00:00:00Z'),
        },
      }),
    },
  })

  const masked = await service.getOnboardingDetails('u1', { includeLimitations: false })
  assert.equal(masked.answers.hasLimitations, true)
  assert.equal(masked.answers.limitations, null)

  const revealed = await service.getOnboardingDetails('u1', { includeLimitations: true })
  assert.deepEqual(revealed.answers.limitations, {
    categories: ['back'],
    otherText: 'Sciatica',
  })
})

test('completeOnboarding rejects missing required experienceLevel and skip applies defaults', async () => {
  let capturedSkipArgs = null
  const service = new OnboardingService({
    repository: {
      findOnboardingDetails: async () => ({
        user: {
          id: 'u1',
          email: 'user@example.com',
          emailVerified: new Date(),
          experienceLevel: null,
          goals: [],
          preferredStyles: [],
          weeklyGoal: null,
        },
        progress: null,
      }),
      completeOrSkip: async (args) => {
        capturedSkipArgs = args
        return {
          alreadyProcessed: false,
          progress: { status: 'SKIPPED' },
          trialStarted: true,
          trialBlocked: false,
          trialSubscription: { creditsRemaining: 5, trialEndsAt: new Date() },
        }
      },
      applyPendingCodesIfVerified: async () => ({ appliedReferral: false, appliedGift: false }),
    },
  })

  await assert.rejects(
    () => service.completeOnboarding({ userId: 'u1', authUser: { email: 'user@example.com', email_confirmed_at: '2026-12-01T00:00:00Z' } }),
    { code: 'ONBOARDING_REQUIRED_STEP_MISSING' },
  )

  const skipRes = await service.skipOnboarding({
    userId: 'u1',
    authUser: { email: 'user@example.com', email_confirmed_at: '2026-12-01T00:00:00Z' },
  })
  assert.equal(skipRes.status, 'SKIPPED')
  assert.equal(capturedSkipArgs.defaultPatch.experienceLevel, 'BEGINNER')
  assert.equal(capturedSkipArgs.defaultPatch.weeklyGoal, 3)
  assert.ok(capturedSkipArgs.defaultPatch.preferredStyles.length === 8)
})

test('unverified user cannot book a session', async () => {
  const res = {
    statusCode: 200,
    body: null,
    status(c) {
      this.statusCode = c
      return this
    },
    json(b) {
      this.body = b
      return this
    },
  }

  await bookSession(
    {
      dbUser: { id: 'u1', emailVerified: null },
      authUser: { email_confirmed_at: null },
      params: { id: 'session-1' },
    },
    res,
  )

  assert.equal(res.statusCode, 403)
  assert.equal(res.body.code, 'EMAIL_VERIFICATION_REQUIRED')
})
