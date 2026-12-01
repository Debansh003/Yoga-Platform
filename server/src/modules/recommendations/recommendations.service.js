import { TIME_OF_DAY_OPTIONS } from '../onboarding/onboarding.config.js'
import { decryptLimitations } from '../onboarding/onboarding.crypto.js'
import { recommendationsRepository } from './recommendations.repository.js'

const GENTLE_STYLES = new Set(['HATHA', 'YIN', 'MEDITATION', 'BREATHWORK', 'PRENATAL'])
const PREGNANCY_SAFE_STYLES = new Set(['PRENATAL', 'MEDITATION', 'BREATHWORK', 'YIN', 'HATHA'])
const INTENSE_STYLES = new Set(['POWER', 'ASHTANGA'])

function getLocalHourAndDay(dateInput, timezone = 'Asia/Kolkata') {
  try {
    const date = new Date(dateInput)
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hour12: false,
      weekday: 'short',
    }).formatToParts(date)

    const hourPart = parts.find((p) => p.type === 'hour')?.value
    const weekdayPart = parts.find((p) => p.type === 'weekday')?.value
    const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
    return {
      hour: Number(hourPart) % 24,
      day: dayMap[weekdayPart] ?? date.getUTCDay(),
    }
  } catch {
    const d = new Date(dateInput)
    return { hour: d.getUTCHours(), day: d.getUTCDay() }
  }
}

function matchesPreferredTime(hour, preferredTimes) {
  if (!preferredTimes || preferredTimes.length === 0) return false
  return preferredTimes.some((bucketId) => {
    const opt = TIME_OF_DAY_OPTIONS.find((item) => item.id === bucketId)
    if (!opt) return false
    const [startHour, endHour] = opt.hours
    return hour >= startHour && hour < endHour
  })
}

function hasPhysicalRestrictions(categories) {
  return (categories || []).some((cat) => cat && cat !== 'none')
}

export function rankSessionsForUser(sessions, user, limitationsCategories = [], options = {}) {
  const limit = options.limit || 4
  const now = options.now ? new Date(options.now) : new Date()
  const horizon72h = new Date(now.getTime() + 72 * 60 * 60 * 1000)
  const horizon7d = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

  const openSessions = (sessions || []).filter(
    (s) => s.bookedCount < s.capacity && new Date(s.startsAt) > now,
  )

  const preferredStyles = new Set(user?.preferredStyles || [])
  const preferredTimes = user?.preferredTimes || []
  const preferredDays = new Set(user?.preferredDays || [])
  const timezone = user?.timezone || 'Asia/Kolkata'

  const isPregnant = limitationsCategories.includes('pregnancy')
  const hasInjuryOrLimitation = hasPhysicalRestrictions(limitationsCategories)

  function isBeginnerFriendly(session) {
    const lvl = session.class?.level
    return lvl === 'BEGINNER' || lvl === 'ALL_LEVELS'
  }

  function isSafeForLimitations(session) {
    const style = session.class?.style
    if (isPregnant) return PREGNANCY_SAFE_STYLES.has(style)
    if (hasInjuryOrLimitation) return !INTENSE_STYLES.has(style)
    return true
  }

  function scoreSession(session) {
    let score = 0
    const cls = session.class || {}
    const { hour, day } = getLocalHourAndDay(session.startsAt, timezone)

    // 1. Style match (highest priority after safety/eligibility)
    if (preferredStyles.size > 0 && preferredStyles.has(cls.style)) {
      score += 40
    }

    // 2. Time of day match
    if (matchesPreferredTime(hour, preferredTimes)) {
      score += 24
    }

    // 3. Day of week match
    if (preferredDays.size > 0 && preferredDays.has(day)) {
      score += 14
    }

    // 4. Limitation safety boost
    if (isPregnant && cls.style === 'PRENATAL') {
      score += 35
    } else if (hasInjuryOrLimitation && GENTLE_STYLES.has(cls.style)) {
      score += 25
    }

    // 5. Beginner / All levels boost
    if (cls.level === 'BEGINNER') score += 15
    else if (cls.level === 'ALL_LEVELS') score += 12

    // 6. 20-45 minutes preferred
    if (cls.durationMin >= 20 && cls.durationMin <= 45) {
      score += 12
    }

    // 7. Earlier availability tie-breaker (within 7 days)
    const hoursAway = Math.max(0, (new Date(session.startsAt).getTime() - now.getTime()) / 36e5)
    score += Math.max(0, 6 - hoursAway / 24)

    return score
  }

  function rankPool(pool) {
    return [...pool]
      .map((session) => ({ session, score: scoreSession(session) }))
      .sort((a, b) => b.score - a.score || new Date(a.session.startsAt) - new Date(b.session.startsAt))
      .slice(0, limit)
      .map((entry) => entry.session)
  }

  // Tier 1: beginner/all-levels, within 72h, limitation-safe, matching preferred styles (if set)
  const tier1 = openSessions.filter((s) => {
    if (!isBeginnerFriendly(s) || !isSafeForLimitations(s)) return false
    if (new Date(s.startsAt) > horizon72h) return false
    if (preferredStyles.size > 0 && !preferredStyles.has(s.class?.style)) return false
    return true
  })
  if (tier1.length >= 2) {
    return { items: rankPool(tier1), fallbackTier: 'primary_72h' }
  }

  // Tier 2: widen window to 7 days with style match + limitation safety
  const tier2 = openSessions.filter((s) => {
    if (!isBeginnerFriendly(s) || !isSafeForLimitations(s)) return false
    if (new Date(s.startsAt) > horizon7d) return false
    if (preferredStyles.size > 0 && !preferredStyles.has(s.class?.style)) return false
    return true
  })
  if (tier2.length >= 2) {
    return { items: rankPool(tier2), fallbackTier: 'widened_7d' }
  }

  // Tier 3: relax style preference within 7 days (keep beginner-friendly + limitation-safe)
  const tier3 = openSessions.filter(
    (s) => isBeginnerFriendly(s) && isSafeForLimitations(s) && new Date(s.startsAt) <= horizon7d,
  )
  if (tier3.length > 0) {
    return { items: rankPool(tier3), fallbackTier: 'relaxed_style_7d' }
  }

  // Tier 4: any beginner-friendly class in the loaded window (14d)
  const tier4 = openSessions.filter((s) => isBeginnerFriendly(s))
  if (tier4.length > 0) {
    return { items: rankPool(tier4), fallbackTier: 'any_beginner' }
  }

  // Tier 5: any open scheduled class at all if studio has only intermediate/advanced scheduled
  if (openSessions.length > 0) {
    return { items: rankPool(openSessions), fallbackTier: 'any_open' }
  }

  return { items: [], fallbackTier: 'none' }
}

export class RecommendationsService {
  constructor(dependencies = {}) {
    this.repository = dependencies.repository || recommendationsRepository
  }

  async getFirstBookingRecommendations(userId, { context = 'first-booking' } = {}) {
    const now = new Date()
    const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)

    const [user, sessions] = await Promise.all([
      this.repository.findUserPreferences(userId),
      this.repository.findCandidateSessions({ from: now, to: in14Days }),
    ])

    let limitationsCategories = []
    if (user?.injuries) {
      try {
        const decrypted = decryptLimitations(user.injuries)
        limitationsCategories = decrypted?.categories || []
      } catch {
        limitationsCategories = []
      }
    }

    const ranked = rankSessionsForUser(sessions, user, limitationsCategories, {
      limit: 4,
      now,
    })

    if (context === 'first-booking') {
      await this.repository
        .recordFirstBookingShown(userId, ranked.items.length, ranked.fallbackTier)
        .catch(() => {})
    }

    const items = ranked.items.map((session) => ({
      id: session.id,
      classId: session.classId,
      title: session.class.title,
      description: session.class.description,
      style: session.class.style,
      level: session.class.level,
      durationMin: session.class.durationMin,
      startsAt: session.startsAt,
      endsAt: session.endsAt,
      capacity: session.capacity,
      bookedCount: session.bookedCount,
      spotsLeft: Math.max(0, session.capacity - session.bookedCount),
      creditCost: 1,
      instructor: {
        name: session.class.instructor?.user?.name || 'ZenFlow Instructor',
        image: session.class.instructor?.user?.image || null,
      },
    }))

    return {
      context,
      fallbackTier: ranked.fallbackTier,
      notifyAvailable: items.length === 0,
      items,
    }
  }
}

export const recommendationsService = new RecommendationsService()
