import prisma from '../config/prisma.js'

const PLAN_TYPES = ['SUBSCRIPTION', 'CLASS_PACK', 'DROP_IN', 'TRIAL']
const BILLING_INTERVALS = ['NONE', 'MONTH', 'QUARTER', 'YEAR']

function finiteInteger(value) {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value)
}

function validateOptionalString(value, field, maxLength, nullable = true) {
  if (value === undefined) return null
  if (value === null && nullable) return null
  if (typeof value !== 'string') return `${field} must be a string.`
  const trimmed = value.trim()
  if (trimmed.length > maxLength) return `${field} must not exceed ${maxLength} characters.`
  return null
}

function validatePlanBody(body, isCreate, existing = null) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Plan data must be a JSON object.'

  if (isCreate) {
    if (typeof body.slug !== 'string' || !body.slug.trim()) return 'slug is required.'
    if (typeof body.name !== 'string' || !body.name.trim()) return 'name is required.'
    if (typeof body.type !== 'string') return 'type is required.'
  }

  if (body.slug !== undefined) {
    const slug = typeof body.slug === 'string' ? body.slug.trim() : ''
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) {
      return 'slug must contain 1-100 lowercase letters, numbers, or hyphens.'
    }
  }
  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 150) {
      return 'name must be a non-empty string of at most 150 characters.'
    }
  }
  if (body.description !== undefined) {
    const error = validateOptionalString(body.description, 'description', 2000)
    if (error) return error
  }
  if (body.type !== undefined && !PLAN_TYPES.includes(body.type)) return 'Invalid plan type.'
  if (body.interval !== undefined && !BILLING_INTERVALS.includes(body.interval)) return 'Invalid billing interval.'
  const planType = body.type ?? existing?.type
  const billingInterval = body.interval ?? existing?.interval ?? 'NONE'

  if (body.priceInr !== undefined) {
    if (!finiteInteger(body.priceInr) || body.priceInr < 0 || body.priceInr > 100000000) {
      return 'priceInr must be an integer from 0 to 100000000 paise.'
    }
  } else if (isCreate) {
    return 'priceInr is required.'
  }

  for (const [field, maximum] of [
    ['priceUsd', 100000000],
    ['credits', 100000],
    ['validityDays', 3650],
    ['trialDays', 365],
    ['recordingAccessDays', 3650],
    ['sortOrder', 10000],
  ]) {
    if (body[field] === undefined) continue
    const nullableField = ['priceUsd', 'credits', 'validityDays'].includes(field)
    if (body[field] === null && nullableField) continue
    if (!finiteInteger(body[field]) || body[field] < 0 || body[field] > maximum) {
      return `${field} must be an integer from 0 to ${maximum}${field === 'credits' || field === 'validityDays' ? ', or null' : ''}.`
    }
  }
  if (body.credits !== undefined && body.credits !== null && !finiteInteger(body.credits)) {
    return 'credits must be a non-negative integer or null.'
  }
  const credits = body.credits !== undefined ? body.credits : (existing?.credits ?? null)
  const validityDays = body.validityDays !== undefined ? body.validityDays : existing?.validityDays
  const trialDays = body.trialDays !== undefined ? body.trialDays : existing?.trialDays
  if (planType === 'SUBSCRIPTION' && !['MONTH', 'QUARTER', 'YEAR'].includes(billingInterval)) {
    return 'Subscription plans require a monthly, quarterly, or yearly billing interval.'
  }
  if (planType === 'CLASS_PACK' && (!Number.isInteger(credits) || credits <= 0)) {
    return 'Class packs require a positive number of credits.'
  }
  if (['CLASS_PACK', 'DROP_IN', 'TRIAL'].includes(planType) && billingInterval !== 'NONE') {
    return 'Class-credit and trial plans must use the NONE billing interval.'
  }
  if (['CLASS_PACK', 'DROP_IN'].includes(planType) &&
      (!Number.isInteger(validityDays) || validityDays <= 0)) {
    return 'Class-credit plans require a positive validityDays value.'
  }
  if (planType === 'TRIAL' &&
      (!Number.isInteger(trialDays) || trialDays <= 0 || !Number.isInteger(credits) || credits <= 0)) {
    return 'Trial plans require positive trialDays and credits values.'
  }
  if (planType === 'DROP_IN' && credits !== null && credits !== 1) {
    return 'Drop-in plans provide exactly one class credit.'
  }

  if (body.features !== undefined) {
    if (!Array.isArray(body.features) || body.features.length > 50) return 'features must be an array of at most 50 strings.'
    if (body.features.some((feature) => typeof feature !== 'string' || !feature.trim() || feature.trim().length > 200)) {
      return 'Each feature must be a non-empty string of at most 200 characters.'
    }
  }
  if (body.isActive !== undefined && typeof body.isActive !== 'boolean') return 'isActive must be a boolean.'

  for (const field of ['razorpayPlanId', 'stripePriceId']) {
    if (body[field] !== undefined) {
      const error = validateOptionalString(body[field], field, 100)
      if (error) return error
    }
  }
  return null
}

function normalizePlanBody(body) {
  const normalized = {}
  for (const field of [
    'name', 'description', 'type', 'interval', 'priceInr', 'priceUsd', 'credits',
    'validityDays', 'trialDays', 'recordingAccessDays', 'features', 'razorpayPlanId',
    'stripePriceId', 'isActive', 'sortOrder',
  ]) {
    if (body[field] !== undefined) normalized[field] = body[field]
  }
  if (normalized.name !== undefined) normalized.name = normalized.name.trim()
  if (normalized.description !== undefined) normalized.description = normalized.description?.trim() || null
  if (normalized.features !== undefined) normalized.features = normalized.features.map((feature) => feature.trim())
  for (const field of ['razorpayPlanId', 'stripePriceId']) {
    if (normalized[field] !== undefined) normalized[field] = normalized[field]?.trim() || null
  }
  return normalized
}

export async function getAdminPlans(req, res) {
  try {
    const plans = await prisma.plan.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: {
          select: {
            subscriptions: { where: { status: 'ACTIVE' } },
            payments: { where: { status: 'SUCCEEDED' } },
          },
        },
      },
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
        priceUsd: plan.priceUsd,
        credits: plan.credits,
        validityDays: plan.validityDays,
        trialDays: plan.trialDays,
        recordingAccessDays: plan.recordingAccessDays,
        features: plan.features,
        isActive: plan.isActive,
        activeSubscribers: plan._count.subscriptions,
        totalPurchases: plan._count.payments,
        createdAt: plan.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error('GET /api/admin/plans error:', error)
    return res.status(500).json({ error: 'Failed to load plans.' })
  }
}

export async function createAdminPlan(req, res) {
  try {
    const supportedFields = new Set([
      'slug', 'name', 'description', 'type', 'interval', 'priceInr', 'priceUsd',
      'credits', 'validityDays', 'trialDays', 'recordingAccessDays', 'features',
      'razorpayPlanId', 'stripePriceId', 'isActive', 'sortOrder',
    ])
    const unsupported = Object.keys(req.body || {}).filter((field) => !supportedFields.has(field))
    if (unsupported.length) return res.status(400).json({ error: `Unsupported plan fields: ${unsupported.join(', ')}` })

    const validationError = validatePlanBody(req.body, true)
    if (validationError) return res.status(400).json({ error: validationError })

    const body = req.body
    const data = {
      ...normalizePlanBody(body),
      slug: body.slug.trim().toLowerCase(),
    }

    const result = await prisma.$transaction(async (tx) => {
      const plan = await tx.plan.create({ data })
      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'admin.plan_create',
          entity: 'Plan',
          entityId: plan.id,
          metadata: { name: plan.name, slug: plan.slug, type: plan.type },
        },
      })
      return plan
    })
    return res.status(201).json({ success: true, plan: result })
  } catch (error) {
    if (error?.code === 'P2002') return res.status(409).json({ error: 'A plan with this slug already exists.' })
    console.error('POST /api/admin/plans error:', error)
    return res.status(500).json({ error: 'Unable to create plan.' })
  }
}

export async function updateAdminPlan(req, res) {
  try {
    const supportedFields = new Set([
      'slug', 'name', 'description', 'type', 'interval', 'priceInr', 'priceUsd',
      'credits', 'validityDays', 'trialDays', 'recordingAccessDays', 'features',
      'razorpayPlanId', 'stripePriceId', 'isActive', 'sortOrder',
    ])
    const unsupported = Object.keys(req.body || {}).filter((field) => !supportedFields.has(field))
    if (unsupported.length) return res.status(400).json({ error: `Unsupported plan fields: ${unsupported.join(', ')}` })

    const existing = await prisma.plan.findUnique({ where: { id: req.params.id } })
    if (!existing) return res.status(404).json({ error: 'Plan not found.' })
    const validationError = validatePlanBody(req.body, false, existing)
    if (validationError) return res.status(400).json({ error: validationError })

    const allowed = normalizePlanBody(req.body)
    if (req.body.slug !== undefined) allowed.slug = req.body.slug.trim().toLowerCase()

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.plan.update({ where: { id: existing.id }, data: allowed })
      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'admin.plan_update',
          entity: 'Plan',
          entityId: existing.id,
          metadata: { previous: { name: existing.name, isActive: existing.isActive }, new: allowed },
        },
      })
      return updated
    })
    return res.status(200).json({ success: true, plan: result })
  } catch (error) {
    if (error?.code === 'P2002') return res.status(409).json({ error: 'A plan with this slug already exists.' })
    console.error('PATCH /api/admin/plans/:id error:', error)
    return res.status(500).json({ error: 'Unable to update plan.' })
  }
}
