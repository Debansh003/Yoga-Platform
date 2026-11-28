import assert from 'node:assert/strict'
import test from 'node:test'
import { createRefundAdminHandler } from './adminPaymentRefundController.js'

function createDatabase(now) {
  const state = {
    payment: {
      id: 'payment-1',
      amount: 5000,
      currency: 'INR',
      providerPaymentId: 'pay-provider-1',
      status: 'SUCCEEDED',
    },
    refunds: [],
    nextRefundId: 1,
  }

  const client = {
    $queryRaw: async () => [],
    payment: {
      findUnique: async ({ where, include }) => {
        if (where.id !== state.payment.id) return null
        return {
          ...state.payment,
          ...(include?.refunds
            ? { refunds: state.refunds.filter((refund) => refund.paymentId === where.id) }
            : {}),
        }
      },
      update: async ({ where, data }) => {
        if (where.id !== state.payment.id) throw new Error('Payment not found')
        Object.assign(state.payment, data)
        return { ...state.payment }
      },
    },
    refund: {
      create: async ({ data }) => {
        const refund = {
          id: `refund-${state.nextRefundId++}`,
          createdAt: new Date(now()),
          ...data,
        }
        state.refunds.push(refund)
        return { ...refund }
      },
      findUnique: async ({ where }) => {
        const refund = where.id
          ? state.refunds.find((entry) => entry.id === where.id)
          : state.refunds.find((entry) => entry.providerRefundId === where.providerRefundId)
        return refund ? { ...refund } : null
      },
      findMany: async ({ where }) => state.refunds
        .filter((refund) => refund.paymentId === where.paymentId)
        .filter((refund) => !where.status || refund.status === where.status)
        .filter((refund) => where.amount === undefined || refund.amount === where.amount)
        .map((refund) => ({ ...refund })),
      update: async ({ where, data }) => {
        const refund = state.refunds.find((entry) => entry.id === where.id)
        if (!refund) throw new Error('Refund not found')
        Object.assign(refund, data)
        return { ...refund }
      },
    },
    auditLog: {
      create: async () => ({}),
    },
  }

  return {
    state,
    prisma: {
      $transaction: (callback) => callback(client),
      ...client,
    },
  }
}

function createRequest() {
  return {
    dbUser: { id: 'admin-1' },
    params: { id: 'payment-1' },
    body: { amount: 5000, reason: 'Customer refund request' },
    ip: '127.0.0.1',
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

function createProviderRefund(status = 'processed') {
  return {
    id: 'rfnd-provider-1',
    paymentId: 'pay-provider-1',
    amount: 5000,
    currency: 'INR',
    status,
    receipt: 'refund-1',
    createdAt: 1_800_000_000,
  }
}

test('records a confirmed gateway refund and updates payment state', async () => {
  const now = () => 1_800_000_000_000
  const { prisma, state } = createDatabase(now)
  let gatewayInput
  const handler = createRefundAdminHandler({
    prisma,
    providerFactory: () => ({
      refundPayment: async (input) => {
        gatewayInput = input
        return createProviderRefund()
      },
      fetchRefunds: async () => [],
    }),
  })
  const response = createResponse()

  await handler(createRequest(), response)

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.refundStatus, 'PROCESSED')
  assert.equal(gatewayInput.receipt, 'refund-1')
  assert.equal(state.refunds[0].status, 'PROCESSED')
  assert.equal(state.payment.status, 'REFUNDED')
})

test('keeps uncertain refunds pending and reconciles by receipt without issuing twice', async () => {
  const now = () => 1_800_000_000_000
  const { prisma, state } = createDatabase(now)
  let refundCalls = 0
  let gatewayHasRefund = false
  const provider = {
    refundPayment: async () => {
      refundCalls += 1
      const error = new Error('Gateway request timed out')
      error.statusCode = 502
      throw error
    },
    fetchRefunds: async () => gatewayHasRefund ? [createProviderRefund()] : [],
  }
  const handler = createRefundAdminHandler({
    prisma,
    providerFactory: () => provider,
  })

  const initialResponse = createResponse()
  await handler(createRequest(), initialResponse)
  assert.equal(initialResponse.statusCode, 202)
  assert.equal(state.refunds[0].status, 'PENDING')

  const pendingResponse = createResponse()
  await handler(createRequest(), pendingResponse)
  assert.equal(pendingResponse.statusCode, 202)
  assert.equal(refundCalls, 1)

  gatewayHasRefund = true
  const reconciledResponse = createResponse()
  await handler(createRequest(), reconciledResponse)
  assert.equal(reconciledResponse.statusCode, 200)
  assert.equal(reconciledResponse.body.refundStatus, 'PROCESSED')
  assert.equal(refundCalls, 1)
  assert.equal(state.refunds.length, 1)
  assert.equal(state.payment.status, 'REFUNDED')
})

test('releases definitive gateway failures so the same balance can be retried', async () => {
  const now = () => 1_800_000_000_000
  const { prisma, state } = createDatabase(now)
  let refundCalls = 0
  const provider = {
    refundPayment: async () => {
      refundCalls += 1
      if (refundCalls === 1) {
        const error = new Error('Refund rejected')
        error.statusCode = 400
        throw error
      }
      return {
        ...createProviderRefund(),
        id: 'rfnd-provider-2',
        receipt: 'refund-2',
      }
    },
    fetchRefunds: async () => [],
  }
  const handler = createRefundAdminHandler({
    prisma,
    providerFactory: () => provider,
  })

  const failedResponse = createResponse()
  await handler(createRequest(), failedResponse)
  assert.equal(failedResponse.statusCode, 400)
  assert.equal(state.refunds[0].status, 'FAILED')
  assert.equal(state.payment.status, 'SUCCEEDED')

  const retryResponse = createResponse()
  await handler(createRequest(), retryResponse)
  assert.equal(retryResponse.statusCode, 200)
  assert.equal(state.refunds.length, 2)
  assert.equal(state.refunds[1].amount, state.payment.amount)
  assert.equal(state.refunds[1].status, 'PROCESSED')
  assert.equal(state.payment.status, 'REFUNDED')
})
