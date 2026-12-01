import { checkRateLimit } from '../middleware/rateLimit.js'
import { recommendationsService } from '../modules/recommendations/recommendations.service.js'

export async function getRecommendations(req, res) {
  checkRateLimit(`recommendations:${req.dbUser.id}`, 20, 60_000)
  const context = req.query.context === 'first-booking' ? 'first-booking' : 'general'
  const data = await recommendationsService.getFirstBookingRecommendations(req.dbUser.id, {
    context,
  })
  return res.status(200).json(data)
}
