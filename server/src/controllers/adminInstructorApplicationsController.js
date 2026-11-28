import prisma from '../config/prisma.js'

function isTransactionConflict(error) {
  return error?.code === 'P2034'
}

async function createAuditAndNotification(tx, { actorId, targetUserId, profileId, action, previousStatus, newStatus, reason }) {
  await tx.auditLog.create({
    data: {
      actorId,
      action,
      entity: 'InstructorProfile',
      entityId: profileId,
      metadata: { targetUserId, previousStatus, newStatus, ...(reason ? { reason } : {}) },
    },
  })

  const notificationCopy = {
    'instructor.application_submit': ['Instructor application submitted', 'Your instructor application is pending administrator review.'],
    'instructor.application_resubmit': ['Instructor application resubmitted', 'Your revised instructor application is pending administrator review.'],
    'instructor.application_approve': ['Instructor application approved', 'Your instructor application was approved. You can now access the instructor dashboard.'],
    'instructor.application_reject': ['Instructor application rejected', reason || 'Your instructor application was rejected.'],
    'instructor.suspend': ['Instructor account suspended', 'Your instructor account has been suspended.'],
    'instructor.reinstate': ['Instructor account reinstated', 'Your instructor account has been reinstated and access restored.'],
  }[action] || [`Instructor account updated`, `Your instructor status changed to ${newStatus}.`]

  await tx.notification.create({
    data: {
      userId: targetUserId,
      type: 'ANNOUNCEMENT',
      channel: 'IN_APP',
      title: notificationCopy[0],
      body: notificationCopy[1],
      payload: { profileId, status: newStatus, reason: reason || null },
      status: 'QUEUED',
    },
  })
}

export async function listInstructorApplications(req, res) {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : 'ALL'
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    const allowedStatuses = ['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']
    if (!allowedStatuses.includes(status)) return res.status(400).json({ error: 'Invalid application status.' })

    const profiles = await prisma.instructorProfile.findMany({
      where: {
        ...(status !== 'ALL' ? { approvalStatus: status } : {}),
        ...(search ? { user: { OR: [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] } } : {}),
      },
      include: { user: { select: { id: true, name: true, email: true, role: true, createdAt: true, emailVerified: true } } },
      orderBy: { updatedAt: 'desc' },
    })

    return res.status(200).json({ applications: profiles })
  } catch (error) {
    console.error('GET admin instructor applications error:', error)
    return res.status(500).json({ error: 'Unable to retrieve instructor applications.' })
  }
}

export async function getInstructorApplication(req, res) {
  try {
    const profile = await prisma.instructorProfile.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, name: true, email: true, role: true, emailVerified: true, createdAt: true } } },
    })
    if (!profile) return res.status(404).json({ error: 'Instructor application not found.' })
    return res.status(200).json({ application: profile })
  } catch (error) {
    console.error('GET admin instructor application error:', error)
    return res.status(500).json({ error: 'Unable to retrieve instructor application.' })
  }
}

export async function approveInstructorApplication(req, res) {
  try {
    const profileId = req.params.id
    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.instructorProfile.findUnique({
        where: { id: profileId },
        include: { user: true },
      })
      if (!profile) throw Object.assign(new Error('Instructor application not found.'), { statusCode: 404 })
      if (profile.approvalStatus !== 'PENDING') throw Object.assign(new Error('Only pending applications can be approved.'), { statusCode: 409 })
      if (profile.userId === req.dbUser.id) throw Object.assign(new Error('Administrators cannot approve their own application.'), { statusCode: 403 })
      if (profile.user.role === 'ADMIN') throw Object.assign(new Error('Administrators cannot approve their own application.'), { statusCode: 403 })
      if (profile.user.role !== 'STUDENT') throw Object.assign(new Error('Application applicant is not eligible.'), { statusCode: 409 })
      if (!profile.user.emailVerified) throw Object.assign(new Error('The applicant email must be verified before approval.'), { statusCode: 403 })

      const transition = await tx.instructorProfile.updateMany({
        where: { id: profile.id, approvalStatus: 'PENDING', isActive: false },
        data: { approvalStatus: 'APPROVED', isActive: true },
      })
      if (transition.count !== 1) {
        throw Object.assign(new Error('The application status changed and is no longer pending.'), { statusCode: 409 })
      }
      const updatedProfile = await tx.instructorProfile.findUnique({ where: { id: profile.id } })
      const user = await tx.user.update({
        where: { id: profile.userId },
        data: { role: 'INSTRUCTOR' },
      })

      await createAuditAndNotification(tx, {
        actorId: req.dbUser.id,
        targetUserId: profile.userId,
        profileId: profile.id,
        action: 'instructor.application_approve',
        previousStatus: 'PENDING',
        newStatus: 'APPROVED',
      })
      return { profile: updatedProfile, user }
    }, { isolationLevel: 'Serializable' })
    return res.status(200).json({ success: true, application: result.profile, user: { id: result.user.id, role: result.user.role } })
  } catch (error) {
    if (isTransactionConflict(error)) {
      return res.status(409).json({ error: 'The instructor application status changed during the approval.' })
    }
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
    console.error('Approve instructor application error:', error)
    return res.status(500).json({ error: 'Failed to approve instructor application.' })
  }
}

export async function rejectInstructorApplication(req, res) {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 1000) : ''
    const profileId = req.params.id
    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.instructorProfile.findUnique({ where: { id: profileId }, include: { user: true } })
      if (!profile) throw Object.assign(new Error('Instructor application not found.'), { statusCode: 404 })
      if (profile.approvalStatus !== 'PENDING') throw Object.assign(new Error('Only pending applications can be rejected.'), { statusCode: 409 })

      const transition = await tx.instructorProfile.updateMany({
        where: { id: profile.id, approvalStatus: 'PENDING', isActive: false },
        data: { approvalStatus: 'REJECTED', isActive: false },
      })
      if (transition.count !== 1) {
        throw Object.assign(new Error('The application status changed and is no longer pending.'), { statusCode: 409 })
      }
      const updatedProfile = await tx.instructorProfile.findUnique({ where: { id: profile.id } })
      await tx.user.update({ where: { id: profile.userId }, data: { role: 'STUDENT' } })
      await createAuditAndNotification(tx, {
        actorId: req.dbUser.id,
        targetUserId: profile.userId,
        profileId: profile.id,
        action: 'instructor.application_reject',
        previousStatus: 'PENDING',
        newStatus: 'REJECTED',
        reason,
      })
      return updatedProfile
    }, { isolationLevel: 'Serializable' })
    return res.status(200).json({ success: true, application: result })
  } catch (error) {
    if (isTransactionConflict(error)) {
      return res.status(409).json({ error: 'The instructor application status changed during the rejection.' })
    }
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
    console.error('Reject instructor application error:', error)
    return res.status(500).json({ error: 'Failed to reject instructor application.' })
  }
}

export async function suspendInstructor(req, res) {
  try {
    const profileId = req.params.id
    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.instructorProfile.findUnique({ where: { id: profileId }, include: { user: true } })
      if (!profile) throw Object.assign(new Error('Instructor not found.'), { statusCode: 404 })
      if (profile.user.role !== 'INSTRUCTOR') throw Object.assign(new Error('Only approved instructors can be suspended.'), { statusCode: 409 })
      if (profile.approvalStatus !== 'APPROVED') throw Object.assign(new Error('Instructor is not approved.'), { statusCode: 409 })

      const transition = await tx.instructorProfile.updateMany({
        where: { id: profile.id, approvalStatus: 'APPROVED', isActive: true },
        data: { approvalStatus: 'SUSPENDED', isActive: false },
      })
      if (transition.count !== 1) {
        throw Object.assign(new Error('The instructor status changed before suspension.'), { statusCode: 409 })
      }
      const updated = await tx.instructorProfile.findUnique({ where: { id: profile.id } })
      await createAuditAndNotification(tx, {
        actorId: req.dbUser.id,
        targetUserId: profile.userId,
        profileId: profile.id,
        action: 'instructor.suspend',
        previousStatus: 'APPROVED',
        newStatus: 'SUSPENDED',
      })
      return updated
    }, { isolationLevel: 'Serializable' })
    return res.status(200).json({ success: true, application: result })
  } catch (error) {
    if (isTransactionConflict(error)) {
      return res.status(409).json({ error: 'The instructor status changed during suspension.' })
    }
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
    console.error('Suspend instructor error:', error)
    return res.status(500).json({ error: 'Failed to suspend instructor.' })
  }
}

export async function reinstateInstructor(req, res) {
  try {
    const profileId = req.params.id
    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.instructorProfile.findUnique({ where: { id: profileId }, include: { user: true } })
      if (!profile) throw Object.assign(new Error('Instructor not found.'), { statusCode: 404 })
      if (profile.approvalStatus !== 'SUSPENDED') throw Object.assign(new Error('Only suspended instructors can be reinstated.'), { statusCode: 409 })
      if (profile.user.role !== 'INSTRUCTOR') throw Object.assign(new Error('Instructor role is missing.'), { statusCode: 409 })

      const transition = await tx.instructorProfile.updateMany({
        where: { id: profile.id, approvalStatus: 'SUSPENDED', isActive: false },
        data: { approvalStatus: 'APPROVED', isActive: true },
      })
      if (transition.count !== 1) {
        throw Object.assign(new Error('The instructor status changed before reinstatement.'), { statusCode: 409 })
      }
      const updated = await tx.instructorProfile.findUnique({ where: { id: profile.id } })
      await createAuditAndNotification(tx, {
        actorId: req.dbUser.id,
        targetUserId: profile.userId,
        profileId: profile.id,
        action: 'instructor.reinstate',
        previousStatus: 'SUSPENDED',
        newStatus: 'APPROVED',
      })
      return updated
    }, { isolationLevel: 'Serializable' })
    return res.status(200).json({ success: true, application: result })
  } catch (error) {
    if (isTransactionConflict(error)) {
      return res.status(409).json({ error: 'The instructor status changed during reinstatement.' })
    }
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message })
    console.error('Reinstate instructor error:', error)
    return res.status(500).json({ error: 'Failed to reinstate instructor.' })
  }
}
