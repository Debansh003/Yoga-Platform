import { checkRateLimit } from '../middleware/rateLimit.js'
import { onboardingService } from '../modules/onboarding/onboarding.service.js'

export async function exportMyData(req, res) {
  checkRateLimit(`user-export:${req.dbUser.id}`, 5, 3_600_000)
  const payload = await onboardingService.buildUserExport(req.dbUser.id)
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Content-Disposition', 'attachment; filename="zenflow-data-export.json"')
  return res.status(200).send(JSON.stringify(payload, null, 2))
}
