import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createAdminMembershipGrantHandler,
  createAdminMembershipRevokeHandler,
  createAdminUserMembershipsHandler,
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
      findFirst: async ({ where }) => {
        assert.equal(where.userId, 'student-1')
        assert.deepEqual(where.status.in, ['ACTIVE', 'TRIALING'])
        assert.ok(where.currentPeriodEnd.gt instanceof Date)
        return activeSubscription
      },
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

function createRevokeDatabase({
  user = { id: 'student-1', email: 'student@example.com', role: 'STUDENT', deletedAt: null },
  failEvent = false,
  subscription = {
    id: 'subscription-1',
    userId: 'student-1',
    planId: 'plan-1',
    status: 'ACTIVE',
    currentPeriodStart: new Date(Date.now() - 1000),
    currentPeriodEnd: new Date(Date.now() + 60_000),
    cancelAtPeriodEnd: false,
    plan: { id: 'plan-1', name: 'Monthly', type: 'SUBSCRIPTION' },
  },
} = {}) {
  const state = { subscription: structuredClone(subscription), events: [] }
  const tx = {
    user: { findUnique: async () => user },
    subscription: {
      findFirst: async ({ where }) => state.subscription?.id === where.id && state.subscription.userId === where.userId
        ? structuredClone(state.subscription)
        : null,
      findMany: async () => state.subscription ? [structuredClone(state.subscription)] : [],
      updateMany: async ({ where, data }) => {
        const current = state.subscription
        if (!current || current.id !== where.id || current.userId !== where.userId ||
          !where.status.in.includes(current.status) || current.currentPeriodEnd <= where.currentPeriodEnd.gt) {
          return { count: 0 }
        }
        Object.assign(current, data)
        return { count: 1 }
      },
    },
    subscriptionEvent: {
      create: async ({ data }) => {
        if (failEvent) throw new Error('synthetic event write failure')
        state.events.push(data)
        return data
      },
    },
  }
  const database = {
    user: tx.user,
    subscription: tx.subscription,
    $transaction: async (callback, options) => {
      assert.equal(options.isolationLevel, 'Serializable')
      const snapshot = structuredClone(state)
      try {
        return await callback(tx)
      } catch (error) {
        state.subscription = snapshot.subscription
        state.events = snapshot.events
        throw error
      }
    },
  }
  return { database, state }
}

function createRevokeRequest(overrides = {}) {
  return {
    params: { id: 'student-1', subscriptionId: 'subscription-1' },
    dbUser: { id: 'admin-1' },
    body: { reason: 'Membership revoked at student request.' },
    ...overrides,
  }
}

function callRevokeHandler(req, res, database) {
  return createAdminMembershipRevokeHandler(database)(req, res)
}

function callMembershipLookup(req, res, database) {
  return createAdminUserMembershipsHandler(database)(req, res, () => {})
}

function createMembershipWorkflowDatabase() {
  const user = { id: 'student-1', email: 'student@example.com', role: 'STUDENT', deletedAt: null }
  const plan = { id: 'plan-1', name: 'Monthly', type: 'SUBSCRIPTION', isActive: true, credits: 8 }
  const state = {
    subscriptions: [{
      id: 'subscription-1',
      userId: user.id,
      planId: plan.id,
      status: 'ACTIVE',
      currentPeriodStart: new Date(Date.now() - 60_000),
      currentPeriodEnd: new Date(Date.now() + 60_000),
      cancelAtPeriodEnd: false,
      cancelledAt: null,
      plan: { id: plan.id, name: plan.name, type: plan.type },
    }],
    events: [],
  }
  const tx = {
    user: { findUnique: async () => user },
    plan: { findUnique: async () => plan },
    subscription: {
      findFirst: async ({ where }) => {
        if (where.id) {
          return state.subscriptions.find((item) => item.id === where.id && item.userId === where.userId) || null
        }
        return state.subscriptions.find((item) =>
          where.status.in.includes(item.status) && item.userId === where.userId &&
          item.currentPeriodEnd > where.currentPeriodEnd.gt
        ) || null
      },
      updateMany: async ({ where, data }) => {
        const subscription = state.subscriptions.find((item) =>
          item.id === where.id && item.userId === where.userId &&
          where.status.in.includes(item.status) && item.currentPeriodEnd > where.currentPeriodEnd.gt
        )
        if (!subscription) return { count: 0 }
        Object.assign(subscription, data)
        return { count: 1 }
      },
      create: async ({ data, include }) => {
        const created = {
          id: `subscription-${state.subscriptions.length + 1}`,
          ...data,
          plan: { ...plan, ...include.plan.select },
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

test('active membership can be revoked and replaced without treating CANCELLED as active', async () => {
  const { database, state } = createMembershipWorkflowDatabase()
  const revokeResponse = createResponse()
  await callRevokeHandler(createRevokeRequest(), revokeResponse, database)

  assert.equal(revokeResponse.statusCode, 200)
  assert.equal(state.subscriptions[0].status, 'CANCELLED')
  assert.equal(state.events[0].type, 'CANCELLED')

  const grantResponse = createResponse()
  await callGrantHandler(createRequest(), grantResponse, database)

  assert.equal(grantResponse.statusCode, 201)
  assert.equal(state.subscriptions.length, 2)
  assert.deepEqual(state.subscriptions.map(({ status }) => status), ['CANCELLED', 'ACTIVE'])
  assert.equal(state.events[1].type, 'CREATED')
})

test('an existing TRIALING membership blocks a duplicate grant', async () => {
  const { database, state } = createDatabase({
    activeSubscription: { id: 'existing-trial', status: 'TRIALING' },
  })
  const response = createResponse()

  await callGrantHandler(createRequest(), response, database)

  assert.equal(response.statusCode, 409)
  assert.match(response.body.error, /already has an active membership/)
  assert.equal(state.subscriptions.length, 0)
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

test('admin revokes an active student membership and records the cancellation event atomically', async () => {
  const { database, state } = createRevokeDatabase()
  const response = createResponse()

  await callRevokeHandler(createRevokeRequest(), response, database)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.success, true)
  assert.equal(response.body.subscription.status, 'CANCELLED')
  assert.equal(response.body.subscription.eligibleForRevocation, false)
  assert.equal(state.subscription.status, 'CANCELLED')
  assert.equal(state.subscription.cancelAtPeriodEnd, false)
  assert.ok(state.subscription.cancelledAt instanceof Date)
  assert.equal(state.events.length, 1)
  assert.equal(state.events[0].type, 'CANCELLED')
  assert.equal(state.events[0].paymentId, null)
  assert.equal(state.events[0].metadata.administeredBy, 'admin-1')
})

test('subscription update rolls back when the cancellation event write fails', async () => {
  const { database, state } = createRevokeDatabase({ failEvent: true })
  const response = createResponse()
  const originalConsoleError = console.error
  console.error = () => {}
  try {
    await callRevokeHandler(createRevokeRequest(), response, database)
  } finally {
    console.error = originalConsoleError
  }
  assert.equal(response.statusCode, 500)
  assert.equal(state.subscription.status, 'ACTIVE')
  assert.equal(state.subscription.cancelledAt, undefined)
  assert.equal(state.events.length, 0)
})

test('rejects unknown student and invalid subscription IDs', async (t) => {
  await t.test('unknown student', async () => {
    const { database, state } = createRevokeDatabase({ user: null })
    const response = createResponse()
    await callRevokeHandler(createRevokeRequest(), response, database)
    assert.equal(response.statusCode, 404)
    assert.equal(state.subscription.status, 'ACTIVE')
  })
  await t.test('missing subscription ID', async () => {
    const { database } = createRevokeDatabase()
    const response = createResponse()
    await callRevokeHandler(createRevokeRequest({ params: { id: 'student-1' } }), response, database)
    assert.equal(response.statusCode, 400)
  })
  await t.test('unknown subscription ID', async () => {
    const { database } = createRevokeDatabase()
    const response = createResponse()
    await callRevokeHandler(
      createRevokeRequest({ params: { id: 'student-1', subscriptionId: 'unknown-subscription' } }),
      response,
      database,
    )
    assert.equal(response.statusCode, 404)
  })
})

test('rejects a membership that does not belong to the selected student', async () => {
  const { database, state } = createRevokeDatabase({
    subscription: { ...createRevokeDatabase().state.subscription, userId: 'student-2' },
  })
  const response = createResponse()
  await callRevokeHandler(createRevokeRequest(), response, database)
  assert.equal(response.statusCode, 404)
  assert.equal(state.subscription.status, 'ACTIVE')
  assert.equal(state.events.length, 0)
})

test('rejects cancelled and expired memberships without changing history', async (t) => {
  for (const [label, patch] of [
    ['cancelled', { status: 'CANCELLED' }],
    ['expired', { currentPeriodEnd: new Date(Date.now() - 1000) }],
  ]) {
    await t.test(label, async () => {
      const original = createRevokeDatabase().state.subscription
      const { database, state } = createRevokeDatabase({ subscription: { ...original, ...patch } })
      const response = createResponse()
      await callRevokeHandler(createRevokeRequest(), response, database)
      assert.equal(response.statusCode, 409)
      assert.equal(state.events.length, 0)
    })
  }
})

test('membership endpoint loads the student with its injected Prisma client and ignores Express next', async () => {
  const { database } = createRevokeDatabase()
  const response = createResponse()
  await callMembershipLookup({ params: { id: 'student-1' } }, response, database)
  assert.equal(response.statusCode, 200)
  assert.equal(response.body.memberships[0].eligibleForRevocation, true)
  assert.equal(response.body.memberships[0].plan.name, 'Monthly')
  assert.equal('paymentId' in response.body.memberships[0], false)
})

test('membership listing returns the expected empty and historical response shapes', async (t) => {
  const now = new Date()
  const baseSubscription = {
    id: 'subscription-1',
    currentPeriodStart: new Date(now.getTime() - 60_000),
    currentPeriodEnd: new Date(now.getTime() + 60_000),
    plan: { id: 'plan-1', name: 'Monthly', type: 'SUBSCRIPTION' },
  }
  const user = { id: 'student-1', email: 'student@example.com', role: 'STUDENT', deletedAt: null }

  for (const [label, records, expectedStatus, eligible] of [
    ['no memberships', [], undefined, undefined],
    ['expired membership', [{ ...baseSubscription, status: 'ACTIVE', currentPeriodEnd: new Date(now.getTime() - 60_000) }], 'EXPIRED', false],
    ['cancelled membership', [{ ...baseSubscription, status: 'CANCELLED' }], 'CANCELLED', false],
  ]) {
    await t.test(label, async () => {
      const response = createResponse()
      await callMembershipLookup({ params: { id: 'student-1' } }, response, {
        user: { findUnique: async () => user },
        subscription: { findMany: async () => records },
      })
      assert.equal(response.statusCode, 200)
      assert.ok(Array.isArray(response.body.memberships))
      if (!records.length) {
        assert.deepEqual(response.body.memberships, [])
      } else {
        assert.equal(response.body.memberships[0].status, expectedStatus)
        assert.equal(response.body.memberships[0].eligibleForRevocation, eligible)
      }
    })
  }
})

test('membership listing rejects invalid and non-student targets', async (t) => {
  for (const user of [null, { id: 'instructor-1', email: 'teacher@example.com', role: 'INSTRUCTOR', deletedAt: null }]) {
    await t.test(user ? 'non-student' : 'invalid ID', async () => {
      const response = createResponse()
      await callMembershipLookup({ params: { id: 'bad-or-non-student' } }, response, {
        user: { findUnique: async () => user },
        subscription: { findMany: async () => [] },
      })
      assert.equal(response.statusCode, 404)
      assert.deepEqual(response.body, { error: 'An active student was not found.' })
    })
  }
})

test('membership lookup diagnostics retain the original error safely and identify the failed operation', async () => {
  const response = createResponse()
  const originalConsoleError = console.error
  const logs = []
  console.error = (...args) => logs.push(args)
  try {
    await callMembershipLookup({ params: { id: 'student-private-id' } }, response, {
      user: {
        findUnique: async () => ({
          id: 'student-private-id',
          email: 'student@example.com',
          role: 'STUDENT',
          deletedAt: null,
        }),
      },
      subscription: {
        findMany: async () => {
          const error = new TypeError('Unexpected undefined data for student-private-id student@example.com Bearer private-token')
          error.code = 'TEST_TYPE_ERROR'
          error.meta = { userId: 'student-private-id', detail: 'student@example.com' }
          throw error
        },
      },
    })
  } finally {
    console.error = originalConsoleError
  }

  assert.equal(response.statusCode, 500)
  assert.deepEqual(response.body, { error: 'Unable to retrieve student memberships.' })
  assert.equal(logs.length, 1)
  assert.equal(logs[0][0], '[AdminMembershipFetch] Controller exception')
  assert.equal(logs[0][1].operation, 'query student subscriptions')
  assert.equal(logs[0][1].name, 'TypeError')
  assert.match(logs[0][1].message, /Unexpected undefined data/)
  assert.equal(logs[0][1].code, 'TEST_TYPE_ERROR')
  assert.deepEqual(logs[0][1].meta, { userId: '[REDACTED_STUDENT_ID]', detail: '[REDACTED_EMAIL]' })
  assert.equal(typeof logs[0][1].stack, 'string')
  assert.doesNotMatch(logs[0][1].stack, /student-private-id|student@example.com|private-token/)
})

test('revoked subscription is no longer returned as active membership access', async () => {
  const { database, state } = createRevokeDatabase()
  const response = createResponse()
  await callRevokeHandler(createRevokeRequest(), response, database)

  const subscriptionResponse = createResponse()
  const user = { id: 'student-1', email: 'student@example.com', name: 'Student' }
  await getMySubscription({ dbUser: user }, subscriptionResponse, {
    subscription: {
      findFirst: async ({ where }) => where.status
        ? null
        : {
            ...state.subscription,
            plan: { name: 'Monthly', type: 'SUBSCRIPTION', interval: 'MONTH', priceInr: 1000 },
          },
      findMany: async () => [{
        ...state.subscription,
        plan: { name: 'Monthly', type: 'SUBSCRIPTION', interval: 'MONTH', priceInr: 1000 },
      }],
    },
  })
  assert.equal(subscriptionResponse.statusCode, 200)
  assert.equal(subscriptionResponse.body.status, 'CANCELLED')
  assert.equal(subscriptionResponse.body.subscription.status, 'CANCELLED')
})
