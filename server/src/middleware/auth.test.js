import assert from 'node:assert/strict'
import test from 'node:test'
import { authenticateSupabaseUser } from './auth.js'
import { requireRole } from './requireRole.js'

test('rejects assistant requests without a Supabase bearer token', async () => {
  const result = { statusCode: null, body: null }
  const req = { get: () => undefined }
  const res = {
    status(statusCode) {
      result.statusCode = statusCode
      return this
    },
    json(body) {
      result.body = body
      return this
    },
  }
  let nextCalled = false

  await authenticateSupabaseUser(req, res, () => {
    nextCalled = true
  })

  assert.equal(result.statusCode, 401)
  assert.deepEqual(result.body, { error: 'Authentication required.' })
  assert.equal(nextCalled, false)
})

test('allows a verified student through the student role guard', async () => {
  let nextCalled = false
  const res = {
    status() {
      throw new Error('A student should not be rejected.')
    },
  }

  await requireRole('STUDENT')({
    authUser: { email: 'student@example.invalid', email_confirmed_at: '2026-01-01T00:00:00.000Z' },
    dbUser: { id: 'student-1', role: 'STUDENT' },
  }, res, () => {
    nextCalled = true
  })

  assert.equal(nextCalled, true)
})
