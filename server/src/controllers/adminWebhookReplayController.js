import crypto from 'node:crypto'
import prisma from '../config/prisma.js'
import { handleRazorpayWebhook } from '../services/razorpayWebhookService.js'

function computeWebhookSignature(rawBody, secret) {
  if (!rawBody || !secret) return ''
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
}

/**
 * Replays a previously stored Razorpay webhook event.
 * Must be mounted behind Supabase authentication and ADMIN role middleware.
 *
 * Dependency note: razorpayWebhookService.js is migrated alongside the
 * public Razorpay webhook endpoint later in this migration batch.
 */
export async function replayAdminWebhook(req, res) {
  try {
    const adminUser = req.dbUser
    const webhookId = req.params.id

    if (!adminUser?.id) {
      return res.status(401).json({ error: 'Authentication required.' })
    }

    if (!webhookId) {
      return res.status(400).json({ error: 'Webhook ID parameter is required.' })
    }

    const eventRecord = await prisma.webhookEvent.findUnique({
      where: { id: webhookId },
    })

    if (!eventRecord) {
      return res.status(404).json({ error: 'Webhook event not found.' })
    }

    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
    if (!webhookSecret) {
      console.error('RAZORPAY_WEBHOOK_SECRET is not configured.')
      return res.status(500).json({ error: 'Webhook replay is not configured.' })
    }

    // Match the original Next.js handler: serialize the stored payload,
    // sign that exact body, clear the prior processing state, then reprocess.
    const rawBody = JSON.stringify(eventRecord.payload)
    const signature = computeWebhookSignature(rawBody, webhookSecret)

    await prisma.webhookEvent.update({
      where: { id: eventRecord.id },
      data: { processedAt: null, error: null },
    })

    const result = await handleRazorpayWebhook({
      rawBody,
      signature,
      eventId: eventRecord.eventId,
    })

    await prisma.auditLog.create({
      data: {
        actorId: adminUser.id,
        action: 'webhook.replay',
        entity: 'WebhookEvent',
        entityId: eventRecord.id,
        metadata: {
          eventId: eventRecord.eventId,
          eventType: eventRecord.type,
          replayResult: result,
        },
      },
    })

    return res.status(200).json({
      success: true,
      message: 'Webhook replayed successfully',
      result,
    })
  } catch (error) {
    console.error('Admin webhook replay error:', error)
    return res.status(error.statusCode || 500).json({
      error: error.statusCode ? error.message : 'Unable to replay webhook event.',
    })
  }
}
