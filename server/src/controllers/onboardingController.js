import { checkRateLimit } from '../middleware/rateLimit.js'
import { onboardingService } from '../modules/onboarding/onboarding.service.js'

export async function getOnboardingConfig(_req, res) {
  return res.status(200).json(onboardingService.getConfig())
}

export async function getMyOnboarding(req, res) {
  const includeLimitations = req.query.includeLimitations === 'true'
  const data = await onboardingService.getOnboardingDetails(req.dbUser.id, {
    includeLimitations,
  })
  return res.status(200).json(data)
}

export async function saveOnboardingStep(req, res) {
  checkRateLimit(`onboarding-step:${req.dbUser.id}`, 30, 60_000)
  const ifMatchVersion = req.get('if-match') || undefined
  const result = await onboardingService.saveStep({
    userId: req.dbUser.id,
    rawStep: req.params.step,
    payload: req.body || {},
    ifMatchVersion,
  })
  return res.status(200).json(result)
}

export async function completeOnboarding(req, res) {
  checkRateLimit(`onboarding-complete:${req.dbUser.id}`, 5, 60_000)
  const ifMatchVersion = req.get('if-match') || undefined
  const result = await onboardingService.completeOnboarding({
    userId: req.dbUser.id,
    authUser: req.authUser,
    payload: req.body || {},
    ifMatchVersion,
  })
  return res.status(200).json(result)
}

export async function submitOnboarding(req, res) {
  checkRateLimit(`onboarding-submit:${req.dbUser.id}`, 5, 60_000)
  const ifMatchVersion = req.get('if-match') || undefined
  const result = await onboardingService.submitOnboarding({
    userId: req.dbUser.id,
    authUser: req.authUser,
    payload: req.body || {},
    ifMatchVersion,
  })
  return res.status(200).json(result)
}

export async function skipOnboarding(req, res) {
  checkRateLimit(`onboarding-skip:${req.dbUser.id}`, 5, 60_000)
  const ifMatchVersion = req.get('if-match') || undefined
  const result = await onboardingService.skipOnboarding({
    userId: req.dbUser.id,
    authUser: req.authUser,
    payload: req.body || {},
    ifMatchVersion,
  })
  return res.status(200).json(result)
}

export async function restartOnboarding(req, res) {
  checkRateLimit(`onboarding-restart:${req.dbUser.id}`, 5, 60_000)
  const result = await onboardingService.restartOnboarding(req.dbUser.id)
  return res.status(200).json(result)
}

export async function dismissChecklist(req, res) {
  checkRateLimit(`onboarding-checklist:${req.dbUser.id}`, 10, 60_000)
  const result = await onboardingService.dismissChecklist(req.dbUser.id)
  return res.status(200).json({ success: true, ...result })
}

export async function dismissWelcome(req, res) {
  checkRateLimit(`onboarding-welcome:${req.dbUser.id}`, 10, 60_000)
  const result = await onboardingService.dismissWelcome(req.dbUser.id)
  return res.status(200).json({ success: true, ...result })
}

export async function deleteMyLimitations(req, res) {
  checkRateLimit(`onboarding-limitations:${req.dbUser.id}`, 10, 60_000)
  const result = await onboardingService.eraseLimitations(req.dbUser.id)
  return res.status(200).json(result)
}

export async function capturePendingCodes(req, res) {
  checkRateLimit(`onboarding-codes:${req.dbUser.id}`, 10, 60_000)
  const result = await onboardingService.captureCodes(
    req.dbUser.id,
    req.authUser,
    req.body || {},
  )
  return res.status(200).json(result)
}

export async function requestVerificationResend(req, res) {
  // Stricter rate limit on verification resend
  checkRateLimit(`verify-resend:${req.dbUser.id}`, 3, 120_000)
  return res.status(200).json({
    allowed: true,
    cooldownSeconds: 60,
  })
}
