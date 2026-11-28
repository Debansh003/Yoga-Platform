import prisma from '../config/prisma.js'

function isTransactionConflict(error) {
  return error?.code === 'P2034'
}

const SPECIALTIES = new Set(['HATHA', 'VINYASA', 'YIN', 'ASHTANGA', 'POWER', 'PRENATAL', 'MEDITATION', 'BREATHWORK'])
const LANGUAGES = new Set(['en', 'hi', 'pa'])
const URL_FIELDS = ['photoUrl', 'introVideoUrl']

function isValidUrl(value) {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function validateApplication(body) {
  const data = body && typeof body === 'object' ? body : {}
  const bio = typeof data.bio === 'string' ? data.bio.trim() : ''
  const specialties = Array.isArray(data.specialties) ? data.specialties : []
  const certifications = Array.isArray(data.certifications) ? data.certifications.map((value) => String(value).trim()).filter(Boolean) : []
  const languages = Array.isArray(data.languages) ? data.languages : []
  const timezone = typeof data.timezone === 'string' ? data.timezone.trim() : ''

  if (bio.length < 20) return 'Professional bio must be at least 20 characters.'
  if (bio.length > 2000) return 'Professional bio must not exceed 2000 characters.'
  if (!specialties.length || specialties.some((value) => !SPECIALTIES.has(value))) return 'One or more yoga specialties are invalid.'
  if (certifications.length > 30) return 'A maximum of 30 certifications is allowed.'
  if (!languages.length || languages.some((value) => !LANGUAGES.has(value))) return 'One or more languages are invalid.'
  if (!timezone || timezone.length > 100) return 'A valid timezone is required.'
  if (data.yearsExperience !== undefined && (!Number.isInteger(Number(data.yearsExperience)) || Number(data.yearsExperience) < 0 || Number(data.yearsExperience) > 80)) {
    return 'Years of experience must be a whole number between 0 and 80.'
  }
  for (const field of URL_FIELDS) {
    if (!isValidUrl(data[field])) return `${field === 'photoUrl' ? 'Profile photo' : 'Introductory video'} must be a valid HTTP or HTTPS URL.`
  }
  if (data.socialLinks !== undefined && (data.socialLinks === null || typeof data.socialLinks !== 'object' || Array.isArray(data.socialLinks))) {
    return 'Social links must be an object.'
  }
  if (data.socialLinks) {
    for (const [key, value] of Object.entries(data.socialLinks)) {
      if (key.length > 50 || (typeof value === 'string' && value.length > 500) || (typeof value !== 'string' && value !== null)) {
        return 'Social links contain invalid values.'
      }
      if (typeof value === 'string' && value && !isValidUrl(value)) return 'Social links must contain valid HTTP or HTTPS URLs.'
    }
  }

  return null
}

function applicationData(req, status = 'PENDING') {
  const body = req.body
  return {
    bio: body.bio.trim(),
    specialties: body.specialties,
    certifications: Array.isArray(body.certifications) ? body.certifications.map((value) => String(value).trim()).filter(Boolean) : [],
    yearsExperience: body.yearsExperience === undefined || body.yearsExperience === '' ? null : Number(body.yearsExperience),
    languages: body.languages,
    timezone: body.timezone.trim(),
    photoUrl: body.photoUrl?.trim() || null,
    introVideoUrl: body.introVideoUrl?.trim() || null,
    socialLinks: body.socialLinks || null,
    approvalStatus: status,
    isActive: status === 'APPROVED',
  }
}

export async function getMyInstructorApplication(req, res) {
  try {
    const profile = await prisma.instructorProfile.findUnique({
      where: { userId: req.dbUser.id },
    })
    let rejectionReason = null
    if (profile?.approvalStatus === 'REJECTED') {
      const notification = await prisma.notification.findFirst({
        where: { userId: req.dbUser.id, title: 'Instructor application rejected' },
        orderBy: { createdAt: 'desc' },
      })
      rejectionReason = notification?.payload?.reason || null
    }
    return res.status(200).json({
      application: profile ? { ...profile, rejectionReason } : null,
    })
  } catch (error) {
    console.error('GET instructor application error:', error)
    return res.status(500).json({ error: 'Unable to load instructor application.' })
  }
}

export async function submitInstructorApplication(req, res) {
  try {
    if (req.dbUser.role !== 'STUDENT') {
      return res.status(409).json({ error: 'Only students can submit an instructor application.' })
    }
    if (!req.dbUser.emailVerified) {
      return res.status(403).json({ error: 'Verify your email before submitting an application.', code: 'EMAIL_VERIFICATION_REQUIRED' })
    }

    const validationError = validateApplication(req.body)
    if (validationError) return res.status(400).json({ error: validationError })

    const data = applicationData(req)
    const application = await prisma.$transaction(async (tx) => {
      const existing = await tx.instructorProfile.findUnique({ where: { userId: req.dbUser.id } })
      if (existing?.approvalStatus === 'PENDING') {
        throw Object.assign(new Error('An instructor application is already pending.'), { statusCode: 409, application: existing })
      }
      if (existing?.approvalStatus === 'APPROVED') {
        throw Object.assign(new Error('You are already an approved instructor.'), { statusCode: 409, application: existing })
      }
      if (existing?.approvalStatus === 'SUSPENDED') {
        throw Object.assign(new Error('Suspended instructor accounts cannot submit a new application.'), { statusCode: 403 })
      }

      let saved
      if (existing) {
        if (existing.approvalStatus !== 'REJECTED') {
          throw Object.assign(new Error('Only rejected applications can be resubmitted.'), { statusCode: 409 })
        }
        const transition = await tx.instructorProfile.updateMany({
          where: { id: existing.id, approvalStatus: 'REJECTED' },
          data,
        })
        if (transition.count !== 1) {
          throw Object.assign(new Error('The application status changed before resubmission.'), { statusCode: 409 })
        }
        saved = await tx.instructorProfile.findUnique({ where: { id: existing.id } })
      } else {
        saved = await tx.instructorProfile.create({ data: { userId: req.dbUser.id, ...data } })
      }

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: existing ? 'instructor.application_resubmit' : 'instructor.application_submit',
          entity: 'InstructorProfile',
          entityId: saved.id,
          metadata: { previousStatus: existing?.approvalStatus || null, newStatus: 'PENDING', applicantEmail: req.dbUser.email },
        },
      })
      await tx.notification.create({
        data: {
          userId: req.dbUser.id,
          type: 'ANNOUNCEMENT',
          channel: 'IN_APP',
          title: existing ? 'Instructor application resubmitted' : 'Instructor application submitted',
          body: existing
            ? 'Your revised instructor application is pending administrator review.'
            : 'Your instructor application is pending administrator review.',
          payload: { applicationId: saved.id, status: 'PENDING' },
          status: 'QUEUED',
        },
      })
      return saved
    }, { isolationLevel: 'Serializable' })

    return res.status(201).json({ success: true, application })
  } catch (error) {
    if (isTransactionConflict(error)) {
      return res.status(409).json({ error: 'The application status changed during submission.' })
    }
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message, ...(error.application ? { application: error.application } : {}) })
    }
    if (error?.code === 'P2002') {
      return res.status(409).json({ error: 'An instructor application is already pending.' })
    }
    console.error('POST instructor application error:', error)
    return res.status(500).json({ error: 'Unable to submit instructor application.' })
  }
}

export async function updateRejectedInstructorApplication(req, res) {
  try {
    if (req.dbUser.role !== 'STUDENT') {
      return res.status(409).json({ error: 'Only students can update a rejected application.' })
    }
    if (!req.dbUser.emailVerified) {
      return res.status(403).json({ error: 'Verify your email before resubmitting an application.', code: 'EMAIL_VERIFICATION_REQUIRED' })
    }
    const validationError = validateApplication(req.body)
    if (validationError) return res.status(400).json({ error: validationError })

    const data = applicationData(req)
    const application = await prisma.$transaction(async (tx) => {
      const existing = await tx.instructorProfile.findUnique({ where: { userId: req.dbUser.id } })
      if (!existing || existing.approvalStatus !== 'REJECTED') {
        throw Object.assign(new Error('Only rejected applications can be resubmitted.'), { statusCode: 409 })
      }

      const transition = await tx.instructorProfile.updateMany({
        where: { id: existing.id, approvalStatus: 'REJECTED' },
        data,
      })
      if (transition.count !== 1) {
        throw Object.assign(new Error('The application status changed before resubmission.'), { statusCode: 409 })
      }

      const saved = await tx.instructorProfile.findUnique({ where: { id: existing.id } })
      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'instructor.application_resubmit',
          entity: 'InstructorProfile',
          entityId: existing.id,
          metadata: { previousStatus: 'REJECTED', newStatus: 'PENDING', applicantEmail: req.dbUser.email },
        },
      })
      await tx.notification.create({
        data: {
          userId: req.dbUser.id,
          type: 'ANNOUNCEMENT',
          channel: 'IN_APP',
          title: 'Instructor application resubmitted',
          body: 'Your revised instructor application is pending administrator review.',
          payload: { applicationId: existing.id, status: 'PENDING' },
          status: 'QUEUED',
        },
      })
      return saved
    }, { isolationLevel: 'Serializable' })

    return res.status(200).json({ success: true, application })
  } catch (error) {
    if (isTransactionConflict(error)) {
      return res.status(409).json({ error: 'The application status changed during resubmission.' })
    }
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
    console.error('PATCH instructor application error:', error)
    return res.status(500).json({ error: 'Unable to update instructor application.' })
  }
}
