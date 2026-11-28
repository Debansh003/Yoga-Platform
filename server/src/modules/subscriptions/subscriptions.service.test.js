import assert from 'node:assert/strict'
import test from 'node:test'
import { SubscriptionsService } from './subscriptions.service.js'

const service = new SubscriptionsService()

test('subscription periods use calendar intervals without month overflow', () => {
  const start = new Date(2025, 0, 31, 12)
  const { end } = service.calculatePeriodDates({ interval: 'MONTH', type: 'SUBSCRIPTION' }, start)

  assert.equal(end.getFullYear(), 2025)
  assert.equal(end.getMonth(), 1)
  assert.equal(end.getDate(), 28)
})

test('credit-pack expiration uses the configured validity days', () => {
  const start = new Date(2025, 5, 1, 12)
  const { end } = service.calculatePeriodDates({
    interval: 'NONE',
    type: 'CLASS_PACK',
    validityDays: 45,
  }, start)

  assert.equal(end.getTime() - start.getTime(), 45 * 24 * 60 * 60 * 1000)
})

test('a credit pack without configured validity is rejected', () => {
  assert.throws(
    () => service.calculatePeriodDates({ interval: 'NONE', type: 'DROP_IN' }),
    { code: 'INVALID_PLAN_VALIDITY' }
  )
})
