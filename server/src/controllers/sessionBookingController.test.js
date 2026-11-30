import assert from 'node:assert/strict'
import test from 'node:test'
import prisma from '../config/prisma.js'
import { bookSession } from './sessionBookingController.js'

test('the configured Prisma client exposes the transaction API used by bookings', () => {
  assert.equal(typeof prisma.$transaction, 'function')
})

function createConcurrentBookingDatabase({
  existingBooking = null,
  subscription = {
    id: 'subscription-1',
    status: 'ACTIVE',
    creditsRemaining: null,
    currentPeriodEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
    plan: { type: 'SUBSCRIPTION' },
  },
  synchronizeInitialReads = true,
} = {}) {
  const state = {
    bookedCount: 0,
    bookings: existingBooking ? [{ ...existingBooking }] : [],
    waitlist: [],
    subscription,
    creditLedger: [],
  }
  const startsAt = new Date(Date.now() + 60 * 60 * 1000)
  let initialReads = 0
  let releaseInitialReads
  const bothInitialReads = new Promise((resolve) => {
    releaseInitialReads = resolve
  })
  let seatUpdateTail = Promise.resolve()
  let nextId = 1

  const tx = {
    classSession: {
      findUnique: async (args) => {
        if (args.select) {
          return {
            status: 'SCHEDULED',
            startsAt,
            bookedCount: state.bookedCount,
            capacity: 1,
          }
        }
        const snapshot = {
          id: 'session-1',
          status: 'SCHEDULED',
          startsAt,
          capacity: 1,
          bookedCount: state.bookedCount,
          class: {
            title: 'Morning yoga',
            isActive: true,
            instructor: { isActive: true, approvalStatus: 'APPROVED' },
          },
          bookings: state.bookings
            .filter((booking) => booking.userId === args.include.bookings.where.userId)
            .map(({ id, status }) => ({ id, status })),
          waitlist: state.waitlist
            .filter((entry) => entry.userId === args.include.waitlist.where.userId)
            .map(({ id, position }) => ({ id, position })),
        }
        initialReads += 1
        if (synchronizeInitialReads) {
          if (initialReads === 2) releaseInitialReads()
          await bothInitialReads
        }
        return snapshot
      },
      updateMany: async ({ where, data }) => {
        let release
        const currentUpdate = new Promise((resolve) => {
          release = resolve
        })
        const previousUpdate = seatUpdateTail
        seatUpdateTail = seatUpdateTail.then(() => currentUpdate)
        await previousUpdate
        try {
          if (state.bookedCount >= where.bookedCount.lt) return { count: 0 }
          state.bookedCount += data.bookedCount.increment
          return { count: 1 }
        } finally {
          release()
        }
      },
    },
    subscription: {
      findFirst: async ({ where }) => {
        if (!state.subscription ||
            !where.status.in.includes(state.subscription.status) ||
            state.subscription.currentPeriodEnd <= where.currentPeriodEnd.gt) {
          return null
        }
        return state.subscription
      },
      updateMany: async ({ where, data }) => {
        if (!state.subscription ||
            state.subscription.creditsRemaining <= where.creditsRemaining.gt ||
            state.subscription.currentPeriodEnd <= where.currentPeriodEnd.gt) {
          return { count: 0 }
        }
        state.subscription.creditsRemaining -= data.creditsRemaining.decrement
        return { count: 1 }
      },
      findUnique: async () => state.subscription,
    },
    creditLedger: {
      create: async ({ data }) => {
        state.creditLedger.push(data)
        return data
      },
    },
    booking: {
      findFirst: async ({ where }) => state.bookings.find((booking) =>
        booking.sessionId === where.sessionId &&
        booking.userId === where.userId &&
        (!where.status || booking.status === where.status)
      ) || null,
      create: async ({ data }) => {
        const booking = { id: `booking-${nextId++}`, ...data }
        state.bookings.push(booking)
        return booking
      },
      updateMany: async ({ where, data }) => {
        const booking = state.bookings.find((candidate) =>
          candidate.id === where.id && candidate.userId === where.userId && candidate.status === where.status
        )
        if (!booking) return { count: 0 }
        Object.assign(booking, data)
        return { count: 1 }
      },
      findUnique: async ({ where }) => state.bookings.find((booking) => booking.id === where.id) || null,
    },
    waitlistEntry: {
      aggregate: async () => ({
        _max: { position: Math.max(0, ...state.waitlist.map((entry) => entry.position)) },
      }),
      create: async ({ data }) => {
        const entry = { id: `waitlist-${nextId++}`, ...data }
        state.waitlist.push(entry)
        return entry
      },
    },
    notification: {
      create: async () => ({}),
    },
  }

  return {
    state,
    database: {
      $transaction: (callback) => callback(tx),
    },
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

test('concurrent bookings cannot claim more than the session capacity', async () => {
  const { database, state } = createConcurrentBookingDatabase()
  const requests = ['student-1', 'student-2'].map((id) => ({
    req: { dbUser: { id }, params: { id: 'session-1' } },
    res: createResponse(),
  }))

  await Promise.all(requests.map(({ req, res }) => bookSession(req, res, database)))

  assert.equal(state.bookedCount, 1)
  assert.equal(state.bookings.length, 1)
  assert.equal(state.waitlist.length, 1)
  assert.deepEqual(
    requests.map(({ res }) => res.body.waitlisted).sort(),
    [false, true]
  )
})

test('a credit-based membership deducts one credit when a booking succeeds', async () => {
  const { database, state } = createConcurrentBookingDatabase({
    subscription: {
      id: 'subscription-credits',
      status: 'ACTIVE',
      creditsRemaining: 2,
      currentPeriodEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
      plan: { type: 'CLASS_PACK' },
    },
    synchronizeInitialReads: false,
  })
  const response = createResponse()

  await bookSession({ dbUser: { id: 'student-1' }, params: { id: 'session-1' } }, response, database)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.creditsRemaining, 1)
  assert.equal(state.subscription.creditsRemaining, 1)
  assert.equal(state.creditLedger.length, 1)
  assert.equal(state.creditLedger[0].reason, 'BOOKING')
})

test('a student can rebook a cancelled session by reusing the existing booking row', async () => {
  const { database, state } = createConcurrentBookingDatabase({
    existingBooking: {
      id: 'booking-cancelled',
      sessionId: 'session-1',
      userId: 'student-1',
      status: 'CANCELLED',
      subscriptionId: 'old-subscription',
      creditUsed: true,
      cancelledAt: new Date(),
      cancelReason: 'Changed plans',
    },
    subscription: {
      id: 'subscription-credits',
      status: 'ACTIVE',
      creditsRemaining: 2,
      currentPeriodEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
      plan: { type: 'CLASS_PACK' },
    },
    synchronizeInitialReads: false,
  })
  const response = createResponse()

  await bookSession({ dbUser: { id: 'student-1' }, params: { id: 'session-1' } }, response, database)

  assert.equal(response.statusCode, 200)
  assert.equal(state.bookings.length, 1)
  assert.equal(state.bookings[0].status, 'BOOKED')
  assert.equal(state.bookings[0].subscriptionId, 'subscription-credits')
  assert.equal(state.bookings[0].cancelledAt, null)
  assert.equal(state.subscription.creditsRemaining, 1)
})

test('concurrent requests from one student cannot create a booking and waitlist entry together', async () => {
  const { database, state } = createConcurrentBookingDatabase({
    subscription: {
      id: 'subscription-credit',
      status: 'ACTIVE',
      creditsRemaining: 2,
      currentPeriodEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
      plan: { type: 'CLASS_PACK' },
    },
  })
  const requests = [1, 2].map(() => ({
    req: { dbUser: { id: 'student-1' }, params: { id: 'session-1' } },
    res: createResponse(),
  }))

  await Promise.all(requests.map(({ req, res }) => bookSession(req, res, database)))

  assert.equal(state.bookedCount, 1)
  assert.equal(state.bookings.length, 1)
  assert.equal(state.waitlist.length, 0)
  assert.equal(state.subscription.creditsRemaining, 1)
  assert.equal(state.creditLedger.length, 1)
  assert.deepEqual(requests.map(({ res }) => res.statusCode).sort(), [200, 409])
})

test('a membership with no remaining credits cannot book or claim a seat', async () => {
  const { database, state } = createConcurrentBookingDatabase({
    subscription: {
      id: 'subscription-empty',
      status: 'ACTIVE',
      creditsRemaining: 0,
      currentPeriodEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
      plan: { type: 'CLASS_PACK' },
    },
    synchronizeInitialReads: false,
  })
  const response = createResponse()

  await bookSession({ dbUser: { id: 'student-1' }, params: { id: 'session-1' } }, response, database)

  assert.equal(response.statusCode, 402)
  assert.match(response.body.error, /No class credits remain/)
  assert.equal(state.bookedCount, 0)
  assert.equal(state.bookings.length, 0)
  assert.equal(state.creditLedger.length, 0)
})

test('an expired active-status membership cannot book a class', async () => {
  const { database, state } = createConcurrentBookingDatabase({
    subscription: {
      id: 'subscription-expired',
      status: 'ACTIVE',
      creditsRemaining: null,
      currentPeriodEnd: new Date(Date.now() - 24 * 60 * 60 * 1000),
      plan: { type: 'SUBSCRIPTION' },
    },
    synchronizeInitialReads: false,
  })
  const response = createResponse()

  await bookSession({ dbUser: { id: 'student-1' }, params: { id: 'session-1' } }, response, database)

  assert.equal(response.statusCode, 402)
  assert.match(response.body.error, /active membership/)
  assert.equal(state.bookings.length, 0)
})
