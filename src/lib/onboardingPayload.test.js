import assert from 'node:assert/strict'
import test from 'node:test'
import { buildOnboardingSubmissionPayload } from './onboardingPayload.js'

test('builds one complete onboarding submission payload from quiz state', () => {
  const answers = {
    experienceLevel: 'BEGINNER',
    goals: ['flexibility', 'stress_relief'],
    limitations: { categories: ['back'], otherText: 'Recent stiffness' },
    preferredStyles: ['HATHA', 'YIN'],
    preferredTimes: ['morning'],
    preferredDays: [1, 3],
    weeklyGoal: 3,
    timezone: 'Asia/Kolkata',
    locale: 'en',
  }

  assert.deepEqual(buildOnboardingSubmissionPayload(answers), answers)
})
