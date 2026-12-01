import assert from 'node:assert/strict'
import test from 'node:test'
import {
  reportMembershipActionFailure,
  reportMembershipRefreshFailure,
  runMembershipMutation,
} from './adminUtils.js'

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

test('successful membership mutation followed by successful refresh reports success once', async () => {
  const events = []
  const result = await runMembershipMutation({
    mutate: async () => { events.push('mutation'); return { success: true } },
    refresh: async () => { events.push('refresh'); return [{ isError: false }, { isError: false }] },
    onSuccess: () => events.push('success'),
    onMutationFailure: () => events.push('mutation-error'),
    onRefreshFailure: () => events.push('refresh-error'),
  })

  assert.equal(result, 'succeeded')
  assert.deepEqual(events, ['mutation', 'success', 'refresh'])
})

test('successful membership mutation followed by failed refresh remains a success', async () => {
  const events = []
  const notifications = []
  const toasts = []
  const result = await runMembershipMutation({
    mutate: async () => { events.push('mutation'); return { success: true } },
    refresh: async () => [{ isError: true, error: new Error('User list unavailable') }],
    onSuccess: () => events.push('success'),
    onMutationFailure: () => events.push('mutation-error'),
    onRefreshFailure: (error) => {
      events.push(`refresh-error:${error.message}`)
      reportMembershipRefreshFailure(
        'grant',
        error,
        (notification) => notifications.push(notification),
        { info: (title, message) => toasts.push({ title, message }), error: () => events.push('false-operation-error') },
      )
    },
  })

  assert.equal(result, 'refresh-failed')
  assert.deepEqual(events, ['mutation', 'success', 'refresh-error:User list unavailable'])
  assert.deepEqual(notifications, [{
    type: 'warning',
    text: 'Membership was granted, but the displayed data could not be refreshed. Refresh the page to see the current state.',
  }])
  assert.deepEqual(toasts, [{ title: 'Membership granted; refresh needed', message: 'User list unavailable' }])
})

test('genuine membership mutation failure preserves the actual backend error', async () => {
  const events = []
  const error = Object.assign(new Error('This user already has an active membership.'), { status: 409 })
  const result = await runMembershipMutation({
    mutate: async () => { throw error },
    refresh: async () => { events.push('refresh'); return [] },
    onSuccess: () => events.push('success'),
    onMutationFailure: (receivedError) => events.push(`mutation-error:${receivedError.status}:${receivedError.message}`),
    onRefreshFailure: () => events.push('refresh-error'),
  })

  assert.equal(result, 'mutation-failed')
  assert.deepEqual(events, ['mutation-error:409:This user already has an active membership.'])
})
