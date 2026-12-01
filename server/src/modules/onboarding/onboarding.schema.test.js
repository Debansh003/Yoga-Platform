import assert from 'node:assert/strict'
import test from 'node:test'
import {
  STEP_SCHEMAS,
  captureCodesSchema,
  isValidIanaTimezone,
} from './onboarding.schema.js'

test('step schemas validate valid payloads and reject unknown fields strictly', () => {
  const validExp = STEP_SCHEMAS.experience.safeParse({ experienceLevel: 'BEGINNER' })
  assert.equal(validExp.success, true)

  const unknownField = STEP_SCHEMAS.experience.safeParse({
    experienceLevel: 'BEGINNER',
    userId: 'spoofed-id',
  })
  assert.equal(unknownField.success, false)

  const validWeekly = STEP_SCHEMAS.weekly_goal.safeParse({ weeklyGoal: 4 })
  assert.equal(validWeekly.success, true)

  const invalidWeekly = STEP_SCHEMAS.weekly_goal.safeParse({ weeklyGoal: 9 })
  assert.equal(invalidWeekly.success, false)
})

test('limitations schema rejects combining none with other selections', () => {
  const bad = STEP_SCHEMAS.limitations.safeParse({
    categories: ['none', 'back'],
    otherText: '',
  })
  assert.equal(bad.success, false)

  const good = STEP_SCHEMAS.limitations.safeParse({
    categories: ['back', 'other'],
    otherText: 'Mild stiffness',
  })
  assert.equal(good.success, true)
})

test('locale schema validates IANA timezones and locales', () => {
  assert.equal(isValidIanaTimezone('Asia/Kolkata'), true)
  assert.equal(isValidIanaTimezone('Invalid/Zone_XYZ'), false)

  const validLocale = STEP_SCHEMAS.locale.safeParse({
    timezone: 'Asia/Kolkata',
    locale: 'pa',
  })
  assert.equal(validLocale.success, true)

  const invalidLocale = STEP_SCHEMAS.locale.safeParse({
    timezone: 'NotATimezone',
    locale: 'en',
  })
  assert.equal(invalidLocale.success, false)
})

test('captureCodesSchema requires at least one safe alphanumeric code', () => {
  assert.equal(captureCodesSchema.safeParse({}).success, false)
  assert.equal(captureCodesSchema.safeParse({ referralCode: 'REF_123' }).success, true)
  assert.equal(captureCodesSchema.safeParse({ giftCode: 'bad code!' }).success, false)
})
