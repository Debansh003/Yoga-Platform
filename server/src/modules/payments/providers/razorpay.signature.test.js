import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import {
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from './razorpay.signature.js'

test('checkout signatures are bound to their order and payment identifiers', () => {
  const secret = 'checkout-secret'
  const orderId = 'order_test_123'
  const paymentId = 'pay_test_456'
  const signature = createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex')

  assert.equal(verifyCheckoutSignature(orderId, paymentId, signature, secret), true)
  assert.equal(verifyCheckoutSignature(orderId, 'pay_test_other', signature, secret), false)
  assert.equal(verifyCheckoutSignature(orderId, paymentId, signature, ''), false)
})

test('webhook signatures are bound to the exact raw payload', () => {
  const secret = 'webhook-secret'
  const payload = '{"event":"payment.captured"}'
  const signature = createHmac('sha256', secret).update(payload).digest('hex')

  assert.equal(verifyWebhookSignature(payload, signature, secret), true)
  assert.equal(verifyWebhookSignature(`${payload} `, signature, secret), false)
  assert.equal(verifyWebhookSignature(payload, signature, ''), false)
})
