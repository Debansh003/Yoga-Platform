import prisma from '../config/prisma.js'
import { getPaymentProvider } from '../services/paymentProvider.js'

function isDefinitiveRejection(error) {
  const status = Number(error?.statusCode)
  return status >= 400 && status < 500 && status !== 408 && status !== 409
}

function statusFromProcessedRefunds(refunds, paymentAmount) {
  const total = refunds
    .filter((refund) => refund.status === 'PROCESSED')
    .reduce((sum, refund) => sum + refund.amount, 0)
  return total >= paymentAmount
    ? 'REFUNDED'
    : total > 0
      ? 'PARTIALLY_REFUNDED'
      : 'SUCCEEDED'
}

async function updateRefundRecord(database, { refundId, paymentId, providerRefund, status, adminId, requestIp }) {
  return database.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${paymentId} FOR UPDATE`
    const refund = await tx.refund.findUnique({ where: { id: refundId } })
    if (!refund || refund.paymentId !== paymentId) {
      const error = new Error('Refund reservation not found for this payment.')
      error.statusCode = 404
      throw error
    }

    const updatedRefund = await tx.refund.update({
      where: { id: refund.id },
      data: {
        status,
        ...(providerRefund?.id ? { providerRefundId: providerRefund.id } : {}),
        ...(adminId ? { processedById: adminId } : {}),
      },
    })
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: { refunds: true },
    })
    const newStatus = statusFromProcessedRefunds(payment.refunds, payment.amount)
    await tx.payment.update({ where: { id: paymentId }, data: { status: newStatus } })
    await tx.auditLog.create({
      data: {
        actorId: adminId || null,
        action: `refund.${status.toLowerCase()}`,
        entity: 'Payment',
        entityId: paymentId,
        metadata: {
          amountPaise: refund.amount,
          refundId: updatedRefund.id,
          providerRefundId: updatedRefund.providerRefundId,
          refundStatus: status,
          paymentStatus: newStatus,
        },
        ip: requestIp,
      },
    })
    return { refund: updatedRefund, paymentStatus: newStatus }
  })
}

export function createRefundAdminHandler(dependencies = {}) {
  const database = dependencies.prisma || prisma
  const providerFactory = dependencies.providerFactory || getPaymentProvider

  return async function refundAdminPayment(req, res) {
    try {
      const adminUser = req.dbUser
      const paymentId = req.params.id
      if (!adminUser?.id) {
        return res.status(401).json({ error: 'Authentication required.' })
      }
      if (!paymentId) {
        return res.status(400).json({ error: 'Payment ID parameter is required' })
      }

      const body = req.body ?? {}
      const reason = typeof body.reason === 'string' ? body.reason.trim() : ''
      const amount = body.amount
      if (reason.length < 3) {
        return res.status(400).json({ error: 'Reason must be at least 3 characters' })
      }
      if (amount !== undefined && (!Number.isSafeInteger(amount) || amount <= 0)) {
        return res.status(400).json({ error: 'Refund amount must be a positive integer in paise' })
      }

      const provider = providerFactory()
      const reservation = await database.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${paymentId} FOR UPDATE`
        const currentPayment = await tx.payment.findUnique({
          where: { id: paymentId },
          include: { refunds: true },
        })
        if (!currentPayment) {
          const error = new Error('Payment record not found')
          error.statusCode = 404
          throw error
        }
        if (!['SUCCEEDED', 'PARTIALLY_REFUNDED'].includes(currentPayment.status)) {
          const error = new Error(`Cannot refund a payment with status '${currentPayment.status}'`)
          error.statusCode = 400
          throw error
        }
        if (!currentPayment.providerPaymentId) {
          const error = new Error('Payment does not have a valid gateway transaction ID')
          error.statusCode = 400
          throw error
        }

        const pending = currentPayment.refunds.find((refund) => refund.status === 'PENDING')
        if (pending) {
          if (amount !== undefined && amount !== pending.amount) {
            const error = new Error('The requested amount does not match the pending refund reservation.')
            error.statusCode = 409
            throw error
          }
          return { payment: currentPayment, refund: pending, existing: true }
        }

        const alreadyRefunded = currentPayment.refunds
          .filter((refund) => refund.status === 'PROCESSED')
          .reduce((sum, refund) => sum + refund.amount, 0)
        const remaining = currentPayment.amount - alreadyRefunded
        if (remaining <= 0) {
          const error = new Error('Payment has already been fully refunded.')
          error.statusCode = 400
          throw error
        }
        if (amount !== undefined && amount > remaining) {
          const error = new Error('Refund amount exceeds the remaining refundable balance.')
          error.statusCode = 400
          throw error
        }
        const refund = await tx.refund.create({
          data: {
            paymentId: currentPayment.id,
            amount: amount ?? remaining,
            reason,
            status: 'PENDING',
            processedById: adminUser.id,
          },
        })
        return { payment: currentPayment, refund, existing: false }
      })

      if (reservation.existing) {
        let providerRefunds
        try {
          providerRefunds = await provider.fetchRefunds(reservation.payment.providerPaymentId)
        } catch {
          return res.status(503).json({
            error: 'Refund status is still pending; the gateway could not be queried safely.',
            refundStatus: 'PENDING',
          })
        }
        const matches = providerRefunds.filter((refund) =>
          refund.receipt === reservation.refund.id ||
          refund.id === reservation.refund.providerRefundId ||
          (reservation.refund.providerRefundId?.startsWith('pending_') &&
            refund.amount === reservation.refund.amount &&
            Number.isFinite(refund.createdAt) &&
            refund.createdAt * 1000 >= reservation.refund.createdAt.getTime() - 2 * 60 * 1000)
        )
        if (matches.length > 1) {
          return res.status(409).json({
            error: 'Multiple gateway refunds match this pending refund; manual reconciliation is required.',
            refundStatus: 'PENDING',
          })
        }
        if (matches.length === 1) {
          const providerRefund = matches[0]
          if (providerRefund.paymentId !== reservation.payment.providerPaymentId ||
              providerRefund.amount !== reservation.refund.amount ||
              providerRefund.currency !== reservation.payment.currency) {
            return res.status(409).json({
              error: 'Gateway refund details do not match the pending refund reservation.',
              refundStatus: 'PENDING',
            })
          }
          const refundStatus = providerRefund.status === 'processed'
            ? 'PROCESSED'
            : providerRefund.status === 'failed'
              ? 'FAILED'
              : 'PENDING'
          const updated = await updateRefundRecord(database, {
            refundId: reservation.refund.id,
            paymentId,
            providerRefund,
            status: refundStatus,
            adminId: adminUser.id,
            requestIp: req.ip,
          })
          return res.status(refundStatus === 'PENDING' ? 202 : 200).json({
            success: true,
            refund: updated.refund,
            refundStatus,
            newStatus: updated.paymentStatus,
            message: 'Existing gateway refund reconciled.',
          })
        }
        return res.status(202).json({
          success: true,
          refund: reservation.refund,
          refundStatus: 'PENDING',
          message: 'No matching gateway refund was found yet; the reservation remains pending to prevent a duplicate refund.',
        })
      }

      let providerRefund
      try {
        providerRefund = await provider.refundPayment({
          paymentId: reservation.payment.providerPaymentId,
          amount: reservation.refund.amount,
          receipt: reservation.refund.id,
          notes: {
            reason,
            adminId: adminUser.id,
            refundRequestId: reservation.refund.id,
          },
        })
      } catch (error) {
        if (isDefinitiveRejection(error)) {
          const failed = await updateRefundRecord(database, {
            refundId: reservation.refund.id,
            paymentId,
            status: 'FAILED',
            adminId: adminUser.id,
            requestIp: req.ip,
          })
          return res.status(error.statusCode).json({
            error: error.message || 'Razorpay rejected the refund.',
            refund: failed.refund,
            refundStatus: 'FAILED',
            newStatus: failed.paymentStatus,
            retryable: true,
          })
        }
        return res.status(202).json({
          success: true,
          refund: reservation.refund,
          refundStatus: 'PENDING',
          message: 'Refund outcome is uncertain; the reservation is retained for gateway reconciliation.',
        })
      }

      if (!providerRefund.id ||
          providerRefund.paymentId !== reservation.payment.providerPaymentId ||
          providerRefund.amount !== reservation.refund.amount ||
          providerRefund.currency !== reservation.payment.currency) {
        return res.status(502).json({
          error: 'Razorpay returned a refund that does not match the requested payment and amount.',
          refund: reservation.refund,
          refundStatus: 'PENDING',
        })
      }

      const refundStatus = providerRefund.status === 'processed'
        ? 'PROCESSED'
        : providerRefund.status === 'failed'
          ? 'FAILED'
          : 'PENDING'
      const updated = await updateRefundRecord(database, {
        refundId: reservation.refund.id,
        paymentId,
        providerRefund,
        status: refundStatus,
        adminId: adminUser.id,
        requestIp: req.ip,
      })
      return res.status(refundStatus === 'PENDING' ? 202 : 200).json({
        success: true,
        refund: updated.refund,
        newStatus: updated.paymentStatus,
        refundStatus,
      })
    } catch (error) {
      console.error('Admin payment refund error:', error)
      return res.status(error.statusCode || 500).json({
        error: error.message || 'Unable to process payment refund.',
        ...(error.code ? { code: error.code } : {}),
      })
    }
  }
}

export const refundAdminPayment = createRefundAdminHandler()
