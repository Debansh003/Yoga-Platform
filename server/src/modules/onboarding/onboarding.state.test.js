import assert from 'node:assert/strict'
import test from 'node:test'
import { computeUserState, validateReturnPath } from './onboarding.state.js'

const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)

test('computeUserState returns UNVERIFIED when email is not confirmed', () => {
  const state = computeUserState({
    user: { role: 'STUDENT', onboardingCompleted: false },
    authUser: { email_confirmed_at: null },
  })

  assert.equal(state.stage, 'UNVERIFIED')
  assert.equal(state.redirectTo, '/verify-email')
  assert.equal(state.flags.canBook, false)
  assert.equal(state.banner.type, 'email_unverified')
})

test('computeUserState returns ONBOARDING and resumes saved step for verified new student', () => {
  const state = computeUserState({
    user: { role: 'STUDENT', emailVerified: new Date(), onboardingCompleted: false },
    authUser: { email_confirmed_at: new Date().toISOString() },
    progress: { status: 'IN_PROGRESS', currentStep: 'styles', flowVersion: 1 },
  })

  assert.equal(state.stage, 'ONBOARDING')
  assert.equal(state.redirectTo, '/onboarding')
  assert.equal(state.onboarding.currentStep, 'styles')
  assert.equal(state.flags.canBook, true)
})

test('computeUserState returns WELCOME_BOOKING after onboarding completed with no booking', () => {
  const state = computeUserState({
    user: { role: 'STUDENT', emailVerified: new Date(), onboardingCompleted: true },
    authUser: { email_confirmed_at: new Date().toISOString() },
    progress: { status: 'COMPLETED', currentStep: 'summary', flowVersion: 1 },
    subscription: {
      status: 'TRIALING',
      creditsRemaining: 5,
      trialEndsAt: futureDate,
      currentPeriodEnd: futureDate,
      plan: { type: 'TRIAL', priceInr: 0 },
    },
    bookingsCount: 0,
  })

  assert.equal(state.stage, 'WELCOME_BOOKING')
  assert.equal(state.redirectTo, '/welcome')
  assert.equal(state.trial.active, true)
  assert.equal(state.trial.creditsRemaining, 5)
  assert.equal(state.checklist.visible, true)
})

test('computeUserState returns READY once user has booked or dismissed welcome', () => {
  const booked = computeUserState({
    user: {
      role: 'STUDENT',
      emailVerified: new Date(),
      onboardingCompleted: true,
      firstBookingAt: new Date(),
    },
    authUser: { email_confirmed_at: new Date().toISOString() },
    progress: { status: 'COMPLETED', currentStep: 'summary', flowVersion: 1 },
    bookingsCount: 1,
  })
  assert.equal(booked.stage, 'READY')
  assert.equal(booked.redirectTo, '/dashboard')
  assert.equal(booked.checklist.visible, false)

  const skippedWelcome = computeUserState({
    user: { role: 'STUDENT', emailVerified: new Date(), onboardingCompleted: true },
    authUser: { email_confirmed_at: new Date().toISOString() },
    progress: { status: 'SKIPPED', currentStep: 'goals', flowVersion: 1 },
    welcomeDismissed: true,
  })
  assert.equal(skippedWelcome.stage, 'READY')
  assert.equal(skippedWelcome.flags.onboardingSkipped, true)
  assert.equal(skippedWelcome.checklist.visible, true)
})

test('computeUserState allows paid user to reach dashboard before finishing quiz', () => {
  const paid = computeUserState({
    user: { role: 'STUDENT', emailVerified: new Date(), onboardingCompleted: false },
    authUser: { email_confirmed_at: new Date().toISOString() },
    progress: { status: 'IN_PROGRESS', currentStep: 'experience', flowVersion: 1 },
    subscription: {
      status: 'ACTIVE',
      creditsRemaining: null,
      currentPeriodEnd: futureDate,
      plan: { type: 'SUBSCRIPTION', priceInr: 149900 },
    },
  })

  assert.equal(paid.stage, 'READY')
  assert.equal(paid.redirectTo, '/dashboard')
  assert.equal(paid.flags.needsQuizFromChecklist, true)
  assert.equal(paid.checklist.visible, true)
})

test('computeUserState respects feature flag and admin/instructor roles', () => {
  const admin = computeUserState({
    user: { role: 'ADMIN', onboardingCompleted: false },
    authUser: { email_confirmed_at: new Date().toISOString() },
  })
  assert.equal(admin.stage, 'READY')
  assert.equal(admin.redirectTo, '/admin')

  const disabled = computeUserState({
    user: { role: 'STUDENT', emailVerified: new Date(), onboardingCompleted: false },
    authUser: { email_confirmed_at: new Date().toISOString() },
    featureFlags: { onboardingEnabled: false },
  })
  assert.equal(disabled.stage, 'READY')
  assert.equal(disabled.redirectTo, '/dashboard')
})

test('validateReturnPath rejects protocol-relative, backslash, and external URLs', () => {
  assert.equal(validateReturnPath('/dashboard/schedule?style=YIN'), '/dashboard/schedule?style=YIN')
  assert.equal(validateReturnPath('//evil.com'), '/dashboard')
  assert.equal(validateReturnPath('https://evil.com'), '/dashboard')
  assert.equal(validateReturnPath('/\\evil.com'), '/dashboard')
  assert.equal(validateReturnPath('/http://evil.com'), '/dashboard')
  assert.equal(validateReturnPath(''), '/dashboard')
})
