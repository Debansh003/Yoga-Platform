import assert from 'node:assert/strict'
import test from 'node:test'
import { OutboxService } from './outbox.service.js'

test('outbox welcome job sends idempotent localized notification', async () => {
  const created = []
  const service = new OutboxService({
    repository: {
      hasWelcomeNotification: async () => created.length > 0,
      createInAppWelcome: async (data) => {
        created.push(data)
        return data
      },
      releaseStaleLocks: async () => ({ count: 0 }),
      claimPendingBatch: async () => [
        { id: 'job-1', type: 'onboarding.welcome', payload: { userId: 'u1', locale: 'en', trialStarted: true } },
        { id: 'job-2', type: 'onboarding.welcome', payload: { userId: 'u1', locale: 'en', trialStarted: true } },
      ],
      markCompleted: async () => ({}),
      markFailedOrRetry: async () => ({}),
    },
  })

  const summary = await service.runBatch(10)
  assert.equal(summary.claimed, 2)
  assert.equal(summary.completed, 2)
  assert.equal(created.length, 1)
  assert.match(created[0].body, /7-day free trial/i)
})

test('outbox AI welcome strips sensitive fields and falls back to static copy on failure', async () => {
  const created = []
  let capturedPrompt = ''
  const service = new OutboxService({
    settings: { aiWelcomeEnabled: true },
    aiProvider: {
      generateReply: async ({ userMessage }) => {
        capturedPrompt = userMessage
        throw new Error('Gemini unavailable')
      },
    },
    repository: {
      hasWelcomeNotification: async () => false,
      findUserBasic: async () => ({ id: 'u1', name: 'Asha', locale: 'en' }),
      createInAppWelcome: async (data) => {
        created.push(data)
        return data
      },
    },
  })

  await service.handleAiWelcomeJob({
    userId: 'u1',
    experienceLevel: 'BEGINNER',
    goals: ['flexibility'],
    preferredStyles: ['HATHA'],
    injuries: 'SHOULD_NEVER_BE_SENT',
  })

  assert.equal(capturedPrompt.includes('SHOULD_NEVER_BE_SENT'), false)
  assert.equal(created.length, 1)
  assert.match(created[0].body, /practice profile is ready/i)
})

test('outbox dispatches certificate.render jobs to certificate renderer', async () => {
  const dispatched = []
  const service = new OutboxService({
    certificateRenderer: async (payload, job) => {
      dispatched.push({ payload, jobId: job.id })
      return { rendered: true }
    },
  })

  const out = await service.processJob({
    id: 'job-cert-1',
    type: 'certificate.render',
    payload: { certificateId: 'cert-99', userId: 'u-1' },
  })
  assert.equal(out.rendered, true)
  assert.equal(dispatched.length, 1)
  assert.equal(dispatched[0].payload.certificateId, 'cert-99')
})
