import prisma from '../config/prisma.js'

/**
 * Express migration of PUT /api/instructor/payout-details.
 * Mount behind authenticateSupabaseUser and the instructor/admin role guard.
 * req.dbUser must be populated by the authentication/role middleware.
 *
 * SECURITY LIMITATION FROM SOURCE: the original handler only checks that a
 * passcode contains at least four characters. It does not verify the passcode.
 * This port preserves that behavior; add real step-up verification before
 * production use.
 */
export async function updateInstructorPayoutDetails(req, res) {
  try {
    const dbUser = req.dbUser
    if (!dbUser?.id) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    const body = req.body || {}
    const {
      accountHolderName,
      accountType,
      bankName,
      accountNumber,
      ifscCode,
      upiId,
      passcode,
    } = body

    // Match the original Zod schema, including optional string fields.
    if (typeof accountHolderName !== 'string' || accountHolderName.length < 3) {
      return res.status(400).json({ error: 'Account holder name must contain at least 3 characters' })
    }
    if (!['BANK_ACCOUNT', 'UPI'].includes(accountType)) {
      return res.status(400).json({ error: 'Invalid account type' })
    }
    for (const [field, value] of Object.entries({ bankName, accountNumber, ifscCode, upiId })) {
      if (value !== undefined && typeof value !== 'string') {
        return res.status(400).json({ error: `Invalid ${field}` })
      }
    }
    if (typeof passcode !== 'string' || passcode.length < 4) {
      return res.status(400).json({ error: 'Step-up authorization passcode required' })
    }

    const profile = await prisma.instructorProfile.findUnique({
      where: { userId: dbUser.id },
    })

    if (!profile) {
      return res.status(403).json({ error: 'Instructor profile not found or pending' })
    }
    if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
      return res.status(403).json({
        error: `Instructor account is ${String(profile.approvalStatus).toLowerCase()}`,
      })
    }

    // Keep the source's masking format, including its behavior when optional
    // bank/UPI fields are omitted by the caller.
    const maskedDetails = accountType === 'UPI'
      ? `UPI ID: ${upiId?.slice(0, 3)}••••@${upiId?.split('@')[1] || 'bank'}`
      : `${bankName || 'Bank'} •••• ${accountNumber?.slice(-4)} (IFSC: ${ifscCode})`

    await prisma.$transaction(async (tx) => {
      await tx.instructorProfile.update({
        where: { id: profile.id },
        data: {
          payoutDetails: {
            accountHolder: accountHolderName,
            type: accountType,
            masked: maskedDetails,
            updatedAt: new Date().toISOString(),
          },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: dbUser.id,
          action: 'INSTRUCTOR_UPDATE_PAYOUT_DETAILS',
          entity: 'InstructorProfile',
          entityId: profile.id,
          metadata: {
            accountType,
            masked: maskedDetails,
          },
        },
      })

      await tx.notification.create({
        data: {
          userId: dbUser.id,
          type: 'ANNOUNCEMENT',
          channel: 'IN_APP',
          title: 'Payout Account Updated',
          body: `Your teaching payout destination was updated to ${maskedDetails}. If you did not make this change, contact security immediately.`,
        },
      })
    })

    return res.status(200).json({
      success: true,
      message: 'Payout details updated and verified.',
      masked: maskedDetails,
    })
  } catch (error) {
    console.error('Error updating instructor payout details:', error)
    return res.status(500).json({ error: 'Failed to update payout details' })
  }
}
