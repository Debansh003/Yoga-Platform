import prisma from '../config/prisma.js'

export function requireRole(...allowedRoles) {
  const allowed = allowedRoles.flat().filter(Boolean)
  return function roleGuard(req, res, next) {
    if (!req.authUser || !req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' })
    }
    if (!allowed.includes(req.dbUser.role)) {
      return res.status(403).json({ error: 'You do not have permission to access this resource.' })
    }
    return next()
  }
}

export async function requireApprovedInstructor(req, res, next) {
  if (req.dbUser.role === 'ADMIN') return next()
  if (req.dbUser.role !== 'INSTRUCTOR') {
    return res.status(403).json({
      error: 'An approved instructor account is required.',
      code: 'INSTRUCTOR_APPLICATION_REQUIRED',
    })
  }
  const profile = await prisma.instructorProfile.findUnique({
    where: { userId: req.dbUser.id },
  })

  if (!profile) {
    return res.status(403).json({
      error: 'Instructor application is required.',
      code: 'INSTRUCTOR_APPLICATION_REQUIRED',
    })
  }

  if (profile.approvalStatus === 'PENDING') {
    return res.status(403).json({
      error: 'Your instructor application is pending approval.',
      code: 'INSTRUCTOR_PENDING',
    })
  }

  if (profile.approvalStatus === 'SUSPENDED') {
    return res.status(403).json({
      error: 'Your instructor account is suspended.',
      code: 'INSTRUCTOR_SUSPENDED',
    })
  }

  if (profile.approvalStatus !== 'APPROVED') {
    if (profile.approvalStatus === 'REJECTED') {
      return res.status(403).json({
        error: 'Your instructor application was rejected.',
        code: 'INSTRUCTOR_REJECTED',
      })
    }
    return res.status(403).json({
      error: 'Your instructor application is not approved.',
      code: 'INSTRUCTOR_NOT_APPROVED',
    })
  }

  if (!profile.isActive) {
    return res.status(403).json({
      error: 'Your instructor account is inactive.',
      code: 'INSTRUCTOR_SUSPENDED',
    })
  }

  return next()
}
