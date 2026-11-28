import assert from 'node:assert/strict'
import test from 'node:test'
import { RazorpayProvider } from './razorpay.provider.js'

test('fetches every refund page for a payment during reconciliation', async () => {
  const provider = new RazorpayProvider({
    keyId: 'rzp_test_fixture',
    keySecret: 'test-secret',
    webhookSecret: 'webhook-secret',
    environment: 'test',
  })
  const requestedSkips = []
  provider.client.refunds.all = async ({ skip }) => {
    requestedSkips.push(skip)
    const items = skip === 0
      ? Array.from({ length: 100 }, (_, index) => ({
          id: `refund-${index}`,
          payment_id: 'payment-1',
          amount: 100,
          currency: 'INR',
          status: 'processed',
          created_at: 1_800_000_000,
        }))
      : [{
          id: 'refund-final',
          payment_id: 'payment-1',
          amount: 100,
          currency: 'INR',
          status: 'processed',
          created_at: 1_800_000_001,
        }]
    return { items }
  }

  const refunds = await provider.fetchRefunds('payment-1')

  assert.deepEqual(requestedSkips, [0, 100])
  assert.equal(refunds.length, 101)
  assert.equal(refunds[100].id, 'refund-final')
})
