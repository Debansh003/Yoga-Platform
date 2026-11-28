import prisma from '../config/prisma.js'

const SPECIALTIES = new Set(['HATHA', 'VINYASA', 'YIN', 'ASHTANGA', 'POWER', 'PRENATAL', 'MEDITATION', 'BREATHWORK'])
const LANGUAGES = new Set(['en', 'hi', 'pa'])

function validateProfile(body) {
  if (body.name !== undefined && (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 100)) return 'Name must be between 2 and 100 characters.'
  if (body.bio !== undefined && (typeof body.bio !== 'string' || body.bio.length > 2000)) return 'Bio must not exceed 2000 characters.'
  if (body.specialties !== undefined && (!Array.isArray(body.specialties) || body.specialties.some((value) => !SPECIALTIES.has(value)))) return 'One or more specialties are invalid.'
  if (body.certifications !== undefined && (!Array.isArray(body.certifications) || body.certifications.some((value) => typeof value !== 'string') || body.certifications.length > 30)) return 'Certifications are invalid.'
  if (body.languages !== undefined && (!Array.isArray(body.languages) || body.languages.some((value) => !LANGUAGES.has(value)))) return 'One or more languages are invalid.'
  if (body.yearsExperience !== undefined && (!Number.isInteger(Number(body.yearsExperience)) || Number(body.yearsExperience) < 0 || Number(body.yearsExperience) > 80)) return 'Years of experience must be between 0 and 80.'
  if (body.timezone !== undefined && (typeof body.timezone !== 'string' || body.timezone.trim().length > 100)) return 'Timezone is invalid.'
  for (const field of ['photoUrl', 'introVideoUrl']) {
    if (body[field] !== undefined && body[field] !== null && body[field] !== '') {
      try {
        const url = new URL(body[field])
        if (!['http:', 'https:'].includes(url.protocol)) return `${field} must use HTTP or HTTPS.`
      } catch {
        return `${field} must be a valid URL.`
      }
    }
  }
  if (body.socialLinks !== undefined && body.socialLinks !== null && (typeof body.socialLinks !== 'object' || Array.isArray(body.socialLinks))) return 'Social links must be an object.'
  if (body.isAcceptingNewClasses !== undefined && typeof body.isAcceptingNewClasses !== 'boolean') return 'isAcceptingNewClasses must be a boolean.'
  return null
}

export async function getInstructorProfile(req, res) {
  try {
    if (req.dbUser.role === 'ADMIN') {
      return res.status(200).json({ profile: null })
    }
    const profile = await prisma.instructorProfile.findUnique({ where: { userId: req.dbUser.id } })
    if (!profile) return res.status(404).json({ error: 'Instructor profile not found.' })
    return res.status(200).json({
      profile: {
        ...profile,
        name: req.dbUser.name,
        email: req.dbUser.email,
      },
    })
  } catch (error) {
    console.error('GET instructor profile error:', error)
    return res.status(500).json({ error: 'Unable to load instructor profile.' })
  }
}

export async function updateInstructorProfile(req, res) {
  try {
    if (req.dbUser.role !== 'INSTRUCTOR') {
      return res.status(403).json({ error: 'Only approved instructors can update their profile.' })
    }
    const validationError = validateProfile(req.body || {})
    if (validationError) return res.status(400).json({ error: validationError })

    const profile = await prisma.instructorProfile.findUnique({ where: { userId: req.dbUser.id } })
    if (!profile) return res.status(404).json({ error: 'Instructor profile not found.' })

    const forbidden = ['approvalStatus', 'isActive', 'revenueSharePercent', 'ratingAvg', 'ratingCount', 'payoutDetails', 'id', 'userId']
    if (Object.keys(req.body || {}).some((key) => forbidden.includes(key))) {
      return res.status(400).json({ error: 'One or more protected profile fields cannot be updated.' })
    }

    const result = await prisma.$transaction(async (tx) => {
      if (req.body.name !== undefined) {
        await tx.user.update({ where: { id: req.dbUser.id }, data: { name: req.body.name.trim() } })
      }

      const allowed = {}
      for (const field of ['bio', 'specialties', 'certifications', 'yearsExperience', 'languages', 'timezone', 'photoUrl', 'introVideoUrl', 'socialLinks', 'isAcceptingNewClasses']) {
        if (req.body[field] !== undefined) {
          allowed[field] = field === 'yearsExperience'
            ? (req.body[field] === '' || req.body[field] === null ? null : Number(req.body[field]))
            : field === 'timezone'
              ? req.body[field].trim()
              : req.body[field]
        }
      }

      return tx.instructorProfile.update({ where: { id: profile.id }, data: allowed })
    })

    return res.status(200).json({ success: true, profile: result })
  } catch (error) {
    console.error('PATCH instructor profile error:', error)
    return res.status(500).json({ error: 'Unable to update instructor profile.' })
  }
}
