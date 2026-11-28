import prisma from '../config/prisma.js'

/**
 * Express equivalent of the original Next.js GET /api/plans handler.
 * This endpoint is public and returns active plans ordered by INR price.
 */
export async function getPlans(req, res) {
  try {
    const plans = await prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { priceInr: 'asc' },
    })

    return res.status(200).json({
      plans: plans.map((plan) => ({
        id: plan.id,
        slug: plan.slug,
        name: plan.name,
        description: plan.description,
        type: plan.type,
        interval: plan.interval,
        priceInr: plan.priceInr,
        credits: plan.credits,
        validityDays: plan.validityDays,
        trialDays: plan.trialDays,
        recordingAccessDays: plan.recordingAccessDays,
        features: plan.features,
      })),
    })
  } catch (error) {
    console.error('Get plans error:', error)
    return res.status(500).json({ error: 'Unable to load plans.' })
  }
}
