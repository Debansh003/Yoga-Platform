import { paymentsWebhookHandler } from '../modules/payments/payments.webhook.js'

export async function handleRazorpayWebhook({ rawBody, signature, eventId }) {
  return paymentsWebhookHandler.handleWebhook(rawBody, signature, eventId)
}
