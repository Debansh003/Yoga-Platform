import { onboardingService } from '../modules/onboarding/onboarding.service.js'

export async function getMyUserState(req, res) {
  const state = await onboardingService.getUserState(req.dbUser.id, req.authUser)
  return res.status(200).json(state)
}
