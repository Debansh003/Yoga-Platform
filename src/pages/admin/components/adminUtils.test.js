import assert from 'node:assert/strict'
import test from 'node:test'
import { reportMembershipActionFailure } from './adminUtils.js'

test('revoke request failures surface the backend error in both admin feedback channels', () => {
  const errorMessage = 'This membership is no longer active and cannot be revoked.'
  const notifications = []
  const toasts = []

  const returnedMessage = reportMembershipActionFailure(
    new Error(errorMessage),
    'revoke',
    (notification) => notifications.push(notification),
    { error: (title, message) => toasts.push({ title, message }) },
  )

  assert.equal(returnedMessage, errorMessage)
  assert.deepEqual(notifications, [{ type: 'error', text: errorMessage }])
  assert.deepEqual(toasts, [{ title: 'Membership not revoked', message: errorMessage }])
})
