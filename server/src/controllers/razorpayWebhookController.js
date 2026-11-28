import { paymentsWebhookHandler } from '../modules/payments/payments.webhook.js'
import { logger } from '../lib/logger.js'

/** POST /api/webhooks/razorpay. Mount before express.json() with express.raw(). */
export async function handleRazorpayWebhook(req, res) {
  const startedAt = Date.now()
  const signature = req.get('x-razorpay-signature')
  const eventId = req.get('x-razorpay-event-id')

  if (!signature) {
    logger.warn('Webhook rejected: missing x-razorpay-signature header')
    return res.status(400).json({ error: 'Missing signature header' })
  }

  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).json({ error: 'Could not read raw webhook body' })
  }

  try {
    const result = await paymentsWebhookHandler.handleWebhook(req.body.toString('utf8'), signature, eventId)
    logger.info({ result, durationMs: Date.now() - startedAt }, 'Webhook handled successfully')
    return res.status(200).json({ received: true, status: result.status, eventId: result.eventId })
  } catch (error) {
    logger.error({ err: error, durationMs: Date.now() - startedAt }, 'Webhook processing error')
    if (error.statusCode === 400 || error.statusCode === 503 || error.name === 'BadRequestError') {
      return res.status(error.statusCode || 400).json({ error: error.message })
    }
    return res.status(500).json({ error: 'Webhook processing encountered an error' })
  }
}
