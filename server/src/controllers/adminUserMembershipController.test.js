import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createAdminMembershipGrantHandler,
  grantAdminMembership,
} from './adminUserMembershipController.js'
import prisma from '../config/prisma.js'
import { getMySubscription } from './subscriptionController.js'
import { requireRole } from '../middleware/requireRole.js'

function createDatabase({ user = { id: 'student-1', email: 'student@example.com', deletedAt: null }, plan = {
  id: 'plan-1',
  name: 'Monthly',
  isActive: true,
  credits: 8,
}, activeSubscription = null } = {}) {
  const state = { subscriptions: [], events: [] }
  const tx = {
    user: { findUnique: async () => user },
    plan: { findUnique: async () => plan },
    subscription: {
      findFirst: async () => activeSubscription,
      create: async ({ data, include }) => {
        const created = {
          id: 'subscription-1',
          ...data,
          plan: include.plan.select,
        }
        state.subscriptions.push(created)
        return created
      },
    },
    subscriptionEvent: {
      create: async ({ data }) => {
        state.events.push(data)
        return data
      },
    },
  }
  return {
    state,
    database: {
      $transaction: async (callback, options) => {
        assert.equal(options.isolationLevel, 'Serializable')
        return callback(tx)
      },
    },
  }
}

function createRequest(overrides = {}) {
  return {
    params: { id: 'student-1' },
    dbUser: { id: 'admin-1' },
    body: {
      planId: 'plan-1',
      durationDays: 30,
      reason: 'Complimentary access for project demonstration',
    },
    ...overrides,
  }
}

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

function callGrantHandler(req, res, database) {
  return createAdminMembershipGrantHandler(database)(req, res, () => {})
}

test('grants an active manual membership and records its reason and administrator', async () => {
  const { database, state } = createDatabase()
  const response = createResponse()

  await callGrantHandler(createRequest(), response, database)

  assert.equal(response.statusCode, 201)
  assert.equal(response.body.subscription.status, 'ACTIVE')
  assert.equal(response.body.subscription.provider, 'MANUAL')
  assert.equal(state.subscriptions.length, 1)
  assert.equal(state.subscriptions[0].creditsRemaining, 8)
  assert.equal(state.subscriptions[0].cancelledAt, null)
  assert.equal(
    state.subscriptions[0].currentPeriodEnd.getTime() - state.subscriptions[0].currentPeriodStart.getTime(),
    30 * 24 * 60 * 60 * 1000
  )
  assert.equal(state.events.length, 1)
  assert.equal(state.events[0].type, 'CREATED')
  assert.equal(state.events[0].paymentId, null)
  assert.deepEqual(state.events[0].metadata, {
    reason: 'Complimentary access for project demonstration',
    grantType: 'COMPLIMENTARY',
    administeredBy: 'admin-1',
    durationDays: 30,
  })
})

test('Express next argument does not replace the Prisma transaction client', async () => {
  const { database, state } = createDatabase()
  const response = createResponse()
  const originalTransaction = prisma.$transaction
  prisma.$transaction = database.$transaction

  try {
    await grantAdminMembership(createRequest(), response, () => {})
  } finally {
    prisma.$transaction = originalTransaction
  }

  assert.equal(response.statusCode, 201)
  assert.equal(state.subscriptions.length, 1)
  assert.equal(state.events.length, 1)
})

test('does not create another subscription when the student already has an active one', async () => {
  const { database, state } = createDatabase({ activeSubscription: { id: 'existing-subscription' } })
  const response = createResponse()

  await callGrantHandler(createRequest(), response, database)

  assert.equal(response.statusCode, 409)
  assert.match(response.body.error, /already has an active membership/)
  assert.equal(state.subscriptions.length, 0)
  assert.equal(state.events.length, 0)
})

test('rejects unknown and inactive plans without writing records', async (t) => {
  for (const [label, plan, expectedStatus] of [
    ['unknown', null, 404],
    ['inactive', { id: 'plan-1', name: 'Inactive', isActive: false, credits: 3 }, 409],
  ]) {
    await t.test(label, async () => {
      const { database, state } = createDatabase({ plan })
      const response = createResponse()

      await callGrantHandler(createRequest(), response, database)

      assert.equal(response.statusCode, expectedStatus)
      assert.equal(state.subscriptions.length, 0)
      assert.equal(state.events.length, 0)
    })
  }
})

test('rejects a missing target user without writing records', async () => {
  const { database, state } = createDatabase({ user: null })
  const response = createResponse()

  await callGrantHandler(createRequest(), response, database)

  assert.equal(response.statusCode, 404)
  assert.equal(state.subscriptions.length, 0)
  assert.equal(state.events.length, 0)
})

test('rejects unsupported duration and blank or oversized reasons', async (t) => {
  for (const body of [
    { durationDays: 60 },
    { reason: '   ' },
    { reason: 'x'.repeat(501) },
  ]) {
    await t.test(JSON.stringify(body), async () => {
      const { database, state } = createDatabase()
      const response = createResponse()

      await callGrantHandler(createRequest({ body: { ...createRequest().body, ...body } }), response, database)

      assert.equal(response.statusCode, 400)
      assert.equal(state.subscriptions.length, 0)
      assert.equal(state.events.length, 0)
    })
  }
})

test('non-admin users are rejected by the admin role middleware', async () => {
  const response = createResponse()
  let calledNext = false

  await requireRole('ADMIN')(
    { authUser: {}, dbUser: { id: 'student-1', role: 'STUDENT' } },
    response,
    () => { calledNext = true }
  )

  assert.equal(response.statusCode, 403)
  assert.equal(response.body.code, 'ROLE_REQUIRED')
  assert.equal(calledNext, false)
})

test('membership endpoint returns an active complimentary subscription first', async () => {
  const now = new Date()
  const activeSubscription = {
    id: 'subscription-1',
    status: 'ACTIVE',
    plan: {
      id: 'plan-1',
      slug: 'monthly',
      name: 'Monthly',
      type: 'SUBSCRIPTION',
      priceInr: 1000,
      interval: 'MONTH',
      credits: null,
      recordingAccessDays: 7,
      features: [],
    },
    creditsRemaining: null,
    currentPeriodStart: now,
    currentPeriodEnd: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
    trialEndsAt: null,
    failedPaymentCount: 0,
    cancelAtPeriodEnd: false,
  }
  const response = createResponse()
  const database = {
    subscription: {
      findFirst: async ({ where }) => where.currentPeriodEnd ? activeSubscription : null,
      findMany: async () => [],
    },
  }

  await getMySubscription({ dbUser: { id: 'student-1', email: 'student@example.com', name: 'Student' } }, response, database)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.subscription.id, 'subscription-1')
  assert.equal(response.body.status, 'ACTIVE')
  assert.equal(response.body.subscription.plan.name, 'Monthly')
})
