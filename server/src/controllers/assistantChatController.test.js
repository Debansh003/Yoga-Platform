import assert from 'node:assert/strict'
import test from 'node:test'
import aiService from '../services/aiService.js'
import { sendChatMessage } from './assistantChatController.js'

function responseRecorder() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

test('returns the provider result unchanged through the assistant controller', async (t) => {
  const expected = {
    reply: 'A genuine fallback reply.',
    suggestedClasses: [],
    modelUsed: 'gemini-3.8-flash',
    source: 'gemini',
  }
  let serviceArgs
  t.mock.method(aiService, 'sendMessage', async (...args) => {
    serviceArgs = args
    return expected
  })
  const res = responseRecorder()
  const startedAt = Date.now() - 100

  await sendChatMessage({
    aiRequestStartedAt: startedAt,
    dbUser: { id: 'student-1' },
    body: { message: 'Suggest a safe pose.', requestId: '8f0a8f4c-9b26-4d81-8f8c-faa934b73f4e' },
  }, res)

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.body, expected)
  assert.deepEqual(serviceArgs, [
    'student-1',
    'Suggest a safe pose.',
    '8f0a8f4c-9b26-4d81-8f8c-faa934b73f4e',
    startedAt + 55_000,
  ])
})

test('returns a sanitized provider code and message through the assistant controller', async (t) => {
  t.mock.method(aiService, 'sendMessage', async () => {
    throw Object.assign(new Error('The AI service is temporarily unavailable. Please try again shortly.'), {
      code: 'AI_PROVIDER_UNAVAILABLE',
      statusCode: 503,
    })
  })
  const res = responseRecorder()

  await sendChatMessage({
    dbUser: { id: 'student-1' },
    body: { message: 'Suggest a safe pose.' },
  }, res)

  assert.equal(res.statusCode, 503)
  assert.deepEqual(res.body, {
    error: 'The AI service is temporarily unavailable. Please try again shortly.',
    code: 'AI_PROVIDER_UNAVAILABLE',
  })
})

test('does not expose Prisma connection details in assistant error responses', async (t) => {
  t.mock.method(aiService, 'sendMessage', async () => {
    throw Object.assign(new Error('database.internal:5432 password=hidden'), {
      name: 'PrismaClientInitializationError',
      code: 'P1001',
    })
  })
  const res = responseRecorder()

  await sendChatMessage({
    dbUser: { id: 'student-1' },
    body: { message: 'Suggest a safe pose.' },
  }, res)

  assert.equal(res.statusCode, 503)
  assert.deepEqual(res.body, {
    error: 'Conversation data is temporarily unavailable. Please try again.',
    code: 'AI_DATABASE_ERROR',
  })
})
