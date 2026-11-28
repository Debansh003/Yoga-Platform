
import prisma from '../config/prisma.js'
import { isConfiguredAdminEmail } from '../lib/rbac/roles.js'

export function requireRole(...allowedRoles) {
  const allowed = allowedRoles.flat().filter(Boolean)

  return async function roleGuard(req, res, next) {
    try {
      if (!req.authUser || !req.dbUser) {
        return res.status(401).json({
          error: 'Authentication required.',
        })
      }

      let user = req.dbUser

      // Verify the Supabase email and check the server-side admin allow-list.
      const verifiedEmail = Boolean(req.authUser.email_confirmed_at)

      const configuredAdmin =
        verifiedEmail &&
        isConfiguredAdminEmail(req.authUser.email)

      // Promote configured administrators if their database role is outdated.
      if (configuredAdmin && user.role !== 'ADMIN') {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            role: 'ADMIN',
            emailVerified:
              user.emailVerified ||
              new Date(req.authUser.email_confirmed_at),
          },
        })

        req.dbUser = user
      }

      // Check the updated database role.
      if (!allowed.includes(user.role)) {
        return res.status(403).json({
          error: 'You do not have permission to access this resource.',
          code: 'ROLE_REQUIRED',
          requiredRoles: allowed,
          actualRole: user.role,
        })
      }

      return next()
    } catch (error) {
      return next(error)
    }
  }
}

export async function requireApprovedInstructor(req, res, next) {
  if (req.dbUser.role === 'ADMIN') {
    return next()
  }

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
