import assert from 'node:assert/strict'
import test from 'node:test'
import { PaymentsService } from './payments.service.js'

function createConcurrentReservationDatabase() {
  const payments = []
  let nextId = 1
  let transactionTail = Promise.resolve()

  const prisma = {
    $transaction: async (callback) => {
      let release
      const currentTransaction = new Promise((resolve) => {
        release = resolve
      })
      const previousTransaction = transactionTail
      transactionTail = transactionTail.then(() => currentTransaction)
      await previousTransaction
      try {
        return await callback({
          $queryRaw: async () => [],
          payment: {
            findFirst: async ({ where }) => payments.find((payment) =>
              payment.userId === where.userId &&
              payment.planId === where.planId &&
              payment.status === where.status
            ) || null,
            create: async ({ data }) => {
              const payment = { id: `payment-${nextId++}`, ...data }
              payments.push(payment)
              return payment
            },
          },
        })
      } finally {
        release()
      }
    },
  }
  return { prisma, payments }
}

test('serializes concurrent reservations for the same user and plan', async () => {
  const { prisma, payments } = createConcurrentReservationDatabase()
  const service = new PaymentsService({ prisma })
  const input = {
    userId: 'student-1',
    plan: { id: 'plan-1' },
    checkoutKey: 'checkout-key',
    checkoutReceipt: 'receipt-1',
    requestedCoupon: '',
    amount: 5000,
    taxAmount: 763,
    discountAmount: 0,
  }

  const [first, second] = await Promise.all([
    service.reserveCheckout(input),
    service.reserveCheckout(input),
  ])

  assert.equal(payments.length, 1)
  assert.equal(first.id, second.id)
})

test('recovers an order created before its ID was persisted', async () => {
  const payment = {
    id: 'payment-1',
    userId: 'student-1',
    planId: 'plan-1',
    providerOrderId: null,
    checkoutKey: 'checkout-key',
    checkoutReceipt: 'receipt-1',
    status: 'PENDING',
    amount: 5000,
    currency: 'INR',
    plan: { name: 'Monthly plan' },
  }
  let createOrderCalls = 0
  const providerOrder = {
    id: 'order-provider-1',
    receipt: 'receipt-1',
    status: 'created',
    amount: 5000,
    currency: 'INR',
  }
  const prisma = {
    $transaction: async (callback) => callback({
      $queryRaw: async () => [],
      payment: {
        findUnique: async () => ({ ...payment }),
        update: async ({ data }) => Object.assign(payment, data),
      },
    }),
  }
  const service = new PaymentsService({
    prisma,
    providerFactory: () => ({
      findOrdersByReceipt: async () => [providerOrder],
      createOrder: async () => {
        createOrderCalls += 1
        return providerOrder
      },
    }),
  })

  const result = await service.getOrCreateCheckoutOrder(payment.id, payment.checkoutKey)

  assert.equal(result.order.id, providerOrder.id)
  assert.equal(payment.providerOrderId, providerOrder.id)
  assert.equal(createOrderCalls, 0)
})

test('activates a subscription only once when payment confirmation is repeated', async () => {
  const payment = {
    id: 'payment-confirmation-1',
    userId: 'student-1',
    status: 'PENDING',
    providerPaymentId: null,
    subscriptionId: null,
    amount: 5000,
    plan: {
      id: 'plan-1',
      name: 'Monthly plan',
      type: 'SUBSCRIPTION',
      interval: 'MONTH',
      credits: null,
    },
    user: { id: 'student-1' },
  }
  let subscriptionCreates = 0
  const prisma = {
    $transaction: async (callback) => callback({
      payment: {
        findUnique: async () => ({ ...payment }),
        updateMany: async ({ where, data }) => {
          if (payment.id !== where.id || payment.status !== where.status) return { count: 0 }
          Object.assign(payment, data)
          return { count: 1 }
        },
        update: async ({ data }) => Object.assign(payment, data),
      },
      subscription: {
        findFirst: async () => null,
      },
      creditLedger: {
        create: async () => ({}),
      },
      auditLog: {
        create: async () => ({}),
      },
      notification: {
        create: async () => ({}),
      },
    }),
  }
  const service = new PaymentsService({
    prisma,
    subscriptionsService: {
      calculatePeriodDates: () => ({
        start: new Date('2026-01-01T00:00:00.000Z'),
        end: new Date('2026-02-01T00:00:00.000Z'),
      }),
    },
    subscriptionsRepository: {
      createOrUpdateSubscription: async () => {
        subscriptionCreates += 1
        return { id: 'subscription-1' }
      },
      recordSubscriptionEvent: async () => ({}),
    },
  })

  const first = await service.confirmPaymentAtomically({
    paymentId: payment.id,
    providerPaymentId: 'provider-payment-1',
    method: 'card',
    rawStatus: 'captured',
    actorId: 'student-1',
  })
  const retry = await service.confirmPaymentAtomically({
    paymentId: payment.id,
    providerPaymentId: 'provider-payment-1',
    method: 'card',
    rawStatus: 'captured',
    actorId: 'student-1',
  })

  assert.equal(first.alreadyProcessed, false)
  assert.equal(retry.alreadyProcessed, true)
  assert.equal(first.subscriptionId, retry.subscriptionId)
  assert.equal(subscriptionCreates, 1)
})
