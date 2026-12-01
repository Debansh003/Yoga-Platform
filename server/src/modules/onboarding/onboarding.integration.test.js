import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import express from 'express'
import { errorHandler } from '../../middleware/errorHandler.js'
import { checkRateLimit } from '../../middleware/rateLimit.js'
import { OnboardingService } from './onboarding.service.js'
import { ONBOARDING_FLOW_VERSION } from './onboarding.config.js'
import { ConflictError } from '../../lib/errors.js'
import { bookSession } from '../../controllers/sessionBookingController.js'

function createInMemoryOnboardingHarness() {
  const users = new Map([
    [
      'user-1',
      {
        id: 'user-1',
        email: 'yogi@example.com',
        name: 'Yogi One',
        role: 'STUDENT',
        timezone: 'Asia/Kolkata',
        locale: 'en',
        emailVerified: new Date('2026-12-01T00:00:00Z'),
        phone: null,
        phoneVerified: null,
        experienceLevel: null,
        goals: [],
        preferredStyles: [],
        preferredTimes: [],
        preferredDays: [],
        weeklyGoal: null,
        injuries: null,
        onboardingCompleted: false,
        trialStartedAt: null,
        trialEndsAt: null,
        firstBookingAt: null,
        welcomeDismissedAt: null,
        checklistDismissedAt: null,
      },
    ],
    [
      'user-2',
      {
        id: 'user-2',
        email: 'yogi@example.com', // same email simulating re-signup trial abuse
        name: 'Yogi Two',
        role: 'STUDENT',
        timezone: 'Asia/Kolkata',
        locale: 'en',
        emailVerified: new Date('2026-12-01T00:00:00Z'),
        phone: null,
        phoneVerified: null,
        experienceLevel: 'BEGINNER',
        goals: [],
        preferredStyles: [],
        preferredTimes: [],
        preferredDays: [],
        weeklyGoal: 3,
        injuries: null,
        onboardingCompleted: false,
        trialStartedAt: null,
        trialEndsAt: null,
        firstBookingAt: null,
        welcomeDismissedAt: null,
        checklistDismissedAt: null,
      },
    ],
    [
      'unverified-1',
      {
        id: 'unverified-1',
        email: 'unverified@example.com',
        name: 'Unverified Yogi',
        role: 'STUDENT',
        timezone: 'Asia/Kolkata',
        locale: 'en',
        emailVerified: null,
        phone: null,
        phoneVerified: null,
        experienceLevel: null,
        goals: [],
        preferredStyles: [],
        preferredTimes: [],
        preferredDays: [],
        weeklyGoal: null,
        injuries: null,
        onboardingCompleted: false,
        trialStartedAt: null,
        trialEndsAt: null,
        firstBookingAt: null,
        welcomeDismissedAt: null,
        checklistDismissedAt: null,
      },
    ],
  ])

  const progresses = new Map()
  const subscriptions = new Map()
  const creditLedger = []
  const trialClaims = new Set()
  const outboxJobs = []
  const activationEvents = []
  let lockTail = Promise.resolve()
  let tickMs = Date.parse('2026-12-01T10:00:00.000Z')

  function withUserLock(fn) {
    let release
    const next = new Promise((r) => {
      release = r
    })
    const prev = lockTail
    lockTail = lockTail.then(() => next)
    return prev.then(async () => {
      try {
        return await fn()
      } finally {
        release()
      }
    })
  }

  const repository = {
    async findUserStateContext(userId) {
      return {
        user: users.get(userId) || null,
        progress: progresses.get(userId) || null,
        subscription: subscriptions.get(userId) || null,
        bookingsCount: 0,
        welcomeDismissed: Boolean(users.get(userId)?.welcomeDismissedAt),
      }
    },
    async findOnboardingDetails(userId) {
      return {
        user: users.get(userId) || null,
        progress: progresses.get(userId) || null,
      }
    },
    async applyPendingCodesIfVerified() {
      return { appliedReferral: false, appliedGift: false }
    },
    async ensureTrialForVerifiedCompletedUser() {
      return false
    },
    async saveStep({ userId, stepId, userPatch, nextStep, expectedVersion, flowVersion }) {
      return withUserLock(async () => {
        const existing = progresses.get(userId)
        if (expectedVersion && existing?.updatedAt?.toISOString() !== expectedVersion) {
          throw new ConflictError('Stale write', 'STALE_ONBOARDING_WRITE')
        }
        const user = { ...users.get(userId), ...userPatch }
        users.set(userId, user)
        tickMs += 1000
        const progress = {
          userId,
          flowVersion,
          status: 'IN_PROGRESS',
          currentStep: nextStep,
          startedAt: existing?.startedAt || new Date(tickMs),
          updatedAt: new Date(tickMs),
        }
        progresses.set(userId, progress)
        activationEvents.push({ userId, type: 'onboarding_step_completed', dedupeKey: stepId })
        return { user, progress }
      })
    },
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
    }) {
      return withUserLock(async () => {
        const user = users.get(userId)
        const existing = progresses.get(userId)
        const targetStatus = mode === 'skip' ? 'SKIPPED' : 'COMPLETED'
        if (existing?.status === targetStatus && user.onboardingCompleted) {
          return {
            alreadyProcessed: true,
            progress: existing,
            user,
            trialStarted: false,
            trialBlocked: false,
            trialSubscription: subscriptions.get(userId) || null,
          }
        }

        const hashes = (trialIdentifiers || []).map((i) => i.hash).filter(Boolean)
        const conflict = hashes.some((h) => trialClaims.has(h)) || Boolean(user.trialStartedAt)
        let trialStarted = false
        let trialSubscription = null

        if (emailVerified && !conflict) {
          hashes.forEach((h) => trialClaims.add(h))
          const now = new Date()
          const endsAt = new Date(now.getTime() + trialConfig.days * 86_400_000)
          trialSubscription = {
            id: `sub-${userId}`,
            status: 'TRIALING',
            creditsRemaining: trialConfig.credits,
            trialEndsAt: endsAt,
            currentPeriodEnd: endsAt,
            plan: { type: 'TRIAL', priceInr: 0 },
          }
          subscriptions.set(userId, trialSubscription)
          creditLedger.push({ userId, delta: trialConfig.credits, reason: 'GIFT' })
          user.trialStartedAt = now
          user.trialEndsAt = endsAt
          trialStarted = true
        }

        const updatedUser = { ...user, ...defaultPatch, ...answerPatch, onboardingCompleted: true }
        users.set(userId, updatedUser)
        tickMs += 1000
        const progress = {
          userId,
          flowVersion,
          status: targetStatus,
          currentStep: mode === 'skip' ? existing?.currentStep || 'welcome' : 'summary',
          updatedAt: new Date(tickMs),
        }
        progresses.set(userId, progress)
        for (const stepId of completedStepIds) {
          activationEvents.push({ userId, type: 'onboarding_step_completed', dedupeKey: stepId })
        }
        outboxJobs.push({ userId, type: 'onboarding.welcome' })
        return {
          alreadyProcessed: false,
          progress,
          user: updatedUser,
          trialStarted,
          trialBlocked: Boolean(emailVerified && conflict),
          trialSubscription,
        }
      })
    },
  }

  const service = new OnboardingService({ repository })
  return { service, users, subscriptions, creditLedger, outboxJobs, activationEvents }
}

function buildTestApp(harness) {
  const app = express()
  app.use(express.json())

  // Test-only auth shim: reads x-test-user-id header to simulate verified JWT context
  app.use((req, _res, next) => {
    const id = req.get('x-test-user-id') || 'user-1'
    const user = harness.users.get(id)
    req.dbUser = user
    req.authUser = {
      id: `supa-${id}`,
      email: user.email,
      email_confirmed_at: user.emailVerified ? user.emailVerified.toISOString() : null,
    }
    next()
  })

  app.get('/api/onboarding/config', (_req, res) => res.json(harness.service.getConfig()))
  app.get('/api/me/state', async (req, res) => {
    res.json(await harness.service.getUserState(req.dbUser.id, req.authUser))
  })
  app.get('/api/me/onboarding', async (req, res) => {
    res.json(
      await harness.service.getOnboardingDetails(req.dbUser.id, {
        includeLimitations: req.query.includeLimitations === 'true',
      }),
    )
  })
  app.patch('/api/me/onboarding/steps/:step', async (req, res) => {
    checkRateLimit(`test-step:${req.dbUser.id}`, 30, 60_000)
    res.json(
      await harness.service.saveStep({
        userId: req.dbUser.id,
        rawStep: req.params.step,
        payload: req.body,
        ifMatchVersion: req.get('if-match') || undefined,
      }),
    )
  })
  app.post('/api/me/onboarding/complete', async (req, res) => {
    res.json(
      await harness.service.completeOnboarding({
        userId: req.dbUser.id,
        authUser: req.authUser,
        payload: req.body,
      }),
    )
  })
  app.post('/api/me/onboarding/submit', async (req, res) => {
    res.json(
      await harness.service.submitOnboarding({
        userId: req.dbUser.id,
        authUser: req.authUser,
        payload: req.body,
        ifMatchVersion: req.get('if-match') || undefined,
      }),
    )
  })
  app.post('/api/me/onboarding/skip', async (req, res) => {
    res.json(
      await harness.service.skipOnboarding({
        userId: req.dbUser.id,
        authUser: req.authUser,
        payload: req.body,
      }),
    )
  })
  app.post('/api/sessions/:id/book', bookSession)
  app.use(errorHandler)
  return app
}

test('API integration: save/resume, stale write, parallel complete idempotency, skip defaults, trial uniqueness, unverified block, and spoofing rejection', async (t) => {
  const harness = createInMemoryOnboardingHarness()
  const server = http.createServer(buildTestApp(harness))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())

  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const apiFetch = (path, { userId = 'user-1', method = 'GET', body, headers = {} } = {}) =>
    fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-test-user-id': userId,
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })

  // 1. User-id spoofing ignored / rejected by Zod strict schema
  const spoofRes = await apiFetch('/api/me/onboarding/steps/experience', {
    method: 'PATCH',
    body: { experienceLevel: 'BEGINNER', userId: 'victim-user' },
  })
  assert.equal(spoofRes.status, 400)

  // 2. Save step and resume
  const step1 = await apiFetch('/api/me/onboarding/steps/experience', {
    method: 'PATCH',
    body: { experienceLevel: 'BEGINNER' },
  })
  assert.equal(step1.status, 200)
  const step1Json = await step1.json()
  assert.equal(step1Json.nextStep, 'goals')
  const v1 = step1Json.version

  // Save goals advancing version
  const step2 = await apiFetch('/api/me/onboarding/steps/goals', {
    method: 'PATCH',
    headers: { 'If-Match': v1 },
    body: { goals: ['flexibility', 'stress_relief'] },
  })
  assert.equal(step2.status, 200)

  // 3. Stale write with old version rejected (409)
  const stale = await apiFetch('/api/me/onboarding/steps/goals', {
    method: 'PATCH',
    headers: { 'If-Match': v1 },
    body: { goals: ['strength'] },
  })
  assert.equal(stale.status, 409)
  assert.equal((await stale.json()).code, 'STALE_ONBOARDING_WRITE')

  // Resume state shows saved step
  const stateRes = await apiFetch('/api/me/state')
  const stateJson = await stateRes.json()
  assert.equal(stateJson.stage, 'ONBOARDING')
  assert.equal(stateJson.onboarding.currentStep, 'limitations')

  // 4. Parallel complete calls create exactly one trial and one ledger entry
  const [c1, c2] = await Promise.all([
    apiFetch('/api/me/onboarding/complete', { method: 'POST', body: {} }),
    apiFetch('/api/me/onboarding/complete', { method: 'POST', body: {} }),
  ])
  assert.equal(c1.status, 200)
  assert.equal(c2.status, 200)
  const [j1, j2] = await Promise.all([c1.json(), c2.json()])
  assert.equal([j1.trialStarted, j2.trialStarted].filter(Boolean).length, 1)
  assert.equal(harness.creditLedger.length, 1)
  assert.equal(harness.creditLedger[0].delta, 5)
  assert.equal(harness.outboxJobs.length, 1)

  // 5. Repeat complete is idempotent
  const c3 = await apiFetch('/api/me/onboarding/complete', { method: 'POST', body: {} })
  assert.equal(c3.status, 200)
  const j3 = await c3.json()
  assert.equal(j3.alreadyCompleted, true)
  assert.equal(harness.creditLedger.length, 1)

  // 6. Second signup with same verified email cannot reuse trial
  const secondTrial = await apiFetch('/api/me/onboarding/complete', {
    userId: 'user-2',
    method: 'POST',
    body: {},
  })
  assert.equal(secondTrial.status, 200)
  const secondJson = await secondTrial.json()
  assert.equal(secondJson.trialStarted, false)
  assert.equal(secondJson.trialBlocked, true)

  // 7. Unverified user can skip onboarding with safe defaults, but cannot book
  const skipRes = await apiFetch('/api/me/onboarding/skip', {
    userId: 'unverified-1',
    method: 'POST',
    body: {},
  })
  assert.equal(skipRes.status, 200)
  assert.equal((await skipRes.json()).status, 'SKIPPED')
  const unverifiedUser = harness.users.get('unverified-1')
  assert.equal(unverifiedUser.experienceLevel, 'BEGINNER')
  assert.equal(unverifiedUser.weeklyGoal, 3)
  assert.equal(unverifiedUser.preferredStyles.length, 8)
  assert.equal(ONBOARDING_FLOW_VERSION, 1)

  const bookUnverified = await apiFetch('/api/sessions/sess-1/book', {
    userId: 'unverified-1',
    method: 'POST',
    body: {},
  })
  assert.equal(bookUnverified.status, 403)
  assert.equal((await bookUnverified.json()).code, 'EMAIL_VERIFICATION_REQUIRED')
})

test('API integration: one batch submission persists every quiz answer with completion and is safely idempotent', async (t) => {
  const harness = createInMemoryOnboardingHarness()
  const server = http.createServer(buildTestApp(harness))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())

  const { port } = server.address()
  const payload = {
    experienceLevel: 'BEGINNER',
    goals: ['flexibility', 'stress_relief'],
    limitations: { categories: ['back'], otherText: 'Recent stiffness' },
    preferredStyles: ['HATHA', 'YIN'],
    preferredTimes: ['morning'],
    preferredDays: [1, 3],
    weeklyGoal: 3,
    timezone: 'Asia/Kolkata',
    locale: 'en',
  }
  const submit = (body) => fetch(`http://127.0.0.1:${port}/api/me/onboarding/submit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-test-user-id': 'user-1' },
    body: JSON.stringify(body),
  })

  const invalid = await submit({ ...payload, userId: 'user-2' })
  assert.equal(invalid.status, 400)
  assert.equal(harness.users.get('user-1').onboardingCompleted, false)

  const response = await submit(payload)
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.equal(result.status, 'COMPLETED')
  assert.equal(result.alreadyCompleted, false)

  const user = harness.users.get('user-1')
  assert.equal(user.experienceLevel, payload.experienceLevel)
  assert.deepEqual(user.goals, payload.goals)
  assert.deepEqual(user.preferredStyles, payload.preferredStyles)
  assert.deepEqual(user.preferredTimes, payload.preferredTimes)
  assert.deepEqual(user.preferredDays, payload.preferredDays)
  assert.equal(user.weeklyGoal, payload.weeklyGoal)
  assert.equal(user.timezone, payload.timezone)
  assert.equal(user.locale, payload.locale)
  assert.equal(user.onboardingCompleted, true)
  assert.equal(harness.activationEvents.filter((event) => event.type === 'onboarding_step_completed').length, 7)
  assert.equal(harness.outboxJobs.length, 1)

  const details = await harness.service.getOnboardingDetails('user-1', { includeLimitations: true })
  assert.deepEqual(details.answers.limitations, payload.limitations)

  const retry = await submit(payload)
  assert.equal(retry.status, 200)
  assert.equal((await retry.json()).alreadyCompleted, true)
  assert.equal(harness.creditLedger.length, 1)
  assert.equal(harness.outboxJobs.length, 1)
  assert.equal(harness.activationEvents.filter((event) => event.type === 'onboarding_step_completed').length, 7)
})
