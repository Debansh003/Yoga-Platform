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
  t.mock.method(aiService, 'sendMessage', async () => expected)
  const res = responseRecorder()

  await sendChatMessage({
    dbUser: { id: 'student-1' },
    body: { message: 'Suggest a safe pose.', requestId: '8f0a8f4c-9b26-4d81-8f8c-faa934b73f4e' },
  }, res)

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.body, expected)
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
