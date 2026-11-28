import prisma from '../config/prisma.js'

const ALLOWED_ROLES = ['ADMIN', 'STUDENT']

/**
 * POST /api/admin/users/role
 * The Express router must apply authenticateSupabaseUser and requireRole('ADMIN').
 * req.dbUser is populated by requireRole middleware.
 */
export async function updateAdminUserRole(req, res) {
  try {
    const adminUser = req.dbUser
    const { targetUserId, newRole } = req.body ?? {}

    if (!targetUserId || !newRole) {
      return res.status(400).json({
        error: 'targetUserId and newRole are required.',
      })
    }

    if (!ALLOWED_ROLES.includes(newRole)) {
      return res.status(400).json({
        error: `Invalid role: ${newRole}. Instructor promotions must use the application approval workflow.`,
      })
    }

    if (targetUserId === adminUser.id) {
      return res.status(403).json({ error: 'Administrators cannot change their own role.' })
    }

    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        email: true,
        role: true,
      },
    })

    if (!target) {
      return res.status(404).json({ error: 'User not found' })
    }

    const previousRole = target.role

    const updatedUser = await prisma.$transaction(async (tx) => {
      const profile = await tx.instructorProfile.findUnique({ where: { userId: targetUserId } })
      if (previousRole === 'INSTRUCTOR' && newRole !== 'INSTRUCTOR') {
        if (profile) {
          await tx.instructorProfile.update({
            where: { id: profile.id },
            data: { approvalStatus: 'SUSPENDED', isActive: false },
          })
        }
      }

      const updated = await tx.user.update({
        where: { id: targetUserId },
        data: { role: newRole },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          updatedAt: true,
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: adminUser.id,
          action: 'user.role_update',
          entity: 'User',
          entityId: targetUserId,
          metadata: {
            targetEmail: target.email,
            previousRole,
            newRole,
            performedBy: adminUser.email,
          },
        },
      })

      return updated
    })

    return res.status(200).json({
      success: true,
      user: updatedUser,
    })
  } catch (error) {
    console.error('Error updating user role:', error)
    return res.status(500).json({
      error: 'Failed to update user role',
    })
  }
}
