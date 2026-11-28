import prisma from '../config/prisma.js'

/**
 * POST /api/admin/users/:id/credits
 * Express router must apply authenticateSupabaseUser + requireRole('ADMIN').
 * req.dbUser is populated by requireRole middleware.
 *
 * SECURITY NOTE: The original Next.js handler only checked that `passcode`
 * was present for adjustments above 10; it did not verify the passcode.
 * This migration preserves that behavior but does not treat it as secure
 * step-up authentication. Add a real verification service before production.
 */
export async function adjustUserCredits(req, res) {
  try {
    const adminUser = req.dbUser
    const targetUserId = req.params.id
    const { delta, reason, passcode } = req.body ?? {}

    if (typeof reason !== 'string' || reason.trim().length < 5) {
      return res.status(400).json({
        error: 'A valid audit justification reason (min 5 chars) is required.',
      })
    }

    const deltaNum = Number.parseInt(delta, 10)
    if (!Number.isInteger(deltaNum) || deltaNum === 0) {
      return res.status(400).json({ error: 'Invalid credit delta' })
    }

    // Preserves the original presence check. This is NOT passcode verification.
    if (Math.abs(deltaNum) > 10 && !passcode) {
      return res.status(403).json({
        error: 'Credit adjustments over 10 require step-up authentication passcode.',
      })
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    })

    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' })
    }

    const result = await prisma.$transaction(async (tx) => {
      const subscription = await tx.subscription.findFirst({
        where: { userId: targetUserId },
        orderBy: { createdAt: 'desc' },
      })

      const currentCredits = subscription?.creditsRemaining ?? 5
      const newBalance = Math.max(0, currentCredits + deltaNum)

      if (subscription) {
        await tx.subscription.update({
          where: { id: subscription.id },
          data: { creditsRemaining: newBalance },
        })
      }

      await tx.creditLedger.create({
        data: {
          userId: targetUserId,
          subscriptionId: subscription?.id,
          reason: 'ADMIN_ADJUSTMENT',
          delta: deltaNum,
          balanceAfter: newBalance,
          note: `[Admin Adjustment by ${adminUser.email}] Reason: ${reason.trim()}`,
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: adminUser.id,
          action: 'admin.credits_adjusted',
          entity: 'User',
          entityId: targetUserId,
          metadata: {
            delta: deltaNum,
            previousBalance: currentCredits,
            newBalance,
            reason: reason.trim(),
            timestamp: new Date().toISOString(),
          },
        },
      })

      return { newBalance }
    })

    return res.status(200).json({
      success: true,
      message: `Credits successfully adjusted. New balance: ${result.newBalance}`,
    })
  } catch (error) {
    console.error('Credit adjustment error:', error)
    return res.status(400).json({
      error: error?.message || 'Failed to adjust credits',
    })
  }
}
