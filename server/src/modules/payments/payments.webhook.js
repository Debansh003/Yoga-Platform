import crypto from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { logger } from "../../lib/logger.js";
import { BadRequestError, PaymentError } from "../../lib/errors.js";
import { env } from "../../lib/env.js";
import { getPaymentProvider } from "./providers/index.js";
import { paymentsService } from "./payments.service.js";

const TERMINAL_ORDER_STATUSES = new Set(["closed", "cancelled", "canceled", "expired", "failed"]);
export class PaymentsWebhookHandler {
    constructor(dependencies = {}) {
        this.prisma = dependencies.prisma || prisma;
        this.env = dependencies.env || env;
        this.providerFactory = dependencies.providerFactory || getPaymentProvider;
        this.paymentsService = dependencies.paymentsService || paymentsService;
    }

    /**
     * Processes incoming Razorpay webhooks idempotently.
     */
    async handleWebhook(rawBody, signature, eventIdHeader) {
        if (!this.env.RAZORPAY_WEBHOOK_SECRET) {
            throw new PaymentError("Razorpay webhook secret is not configured on the server.", 503, "WEBHOOK_NOT_CONFIGURED");
        }
        const provider = this.providerFactory();
        // 1. Verify HMAC SHA256 webhook signature
        const isValid = provider.verifyWebhookSignature(rawBody, signature);
        if (!isValid) {
            logger.warn({ signatureHeaderPresent: Boolean(signature) }, "Webhook signature mismatch rejected");
            throw new BadRequestError("Invalid webhook signature");
        }
        // 2. Parse JSON payload
        let event;
        try {
            event = JSON.parse(rawBody);
        }
        catch {
            throw new BadRequestError("Invalid JSON body");
        }
        const eventType = event.event;
        // Razorpay event id comes either in header 'x-razorpay-event-id' or payload
        if (typeof eventType !== "string" || !eventType) {
            throw new BadRequestError("Webhook event type is missing.");
        }
        const eventId = String(eventIdHeader || event.id || `evt_${crypto.createHash("sha256").update(rawBody).digest("hex")}`);
        logger.info({ eventType, eventId }, "Processing Razorpay webhook event");
        // 3. Idempotency Check via WebhookEvent table
        const existingEvent = await this.prisma.webhookEvent.findUnique({
            where: {
                provider_eventId: {
                    provider: "razorpay",
                    eventId,
                },
            },
        });
        if (existingEvent && existingEvent.processedAt) {
            logger.info({ eventId, eventType }, "Webhook event already processed (idempotent skip)");
            return {
                status: "skipped",
                eventType,
                eventId,
                message: "Duplicate event already processed",
            };
        }
        // Create or update WebhookEvent entry
        const webhookRecord = await this.prisma.webhookEvent.upsert({
            where: {
                provider_eventId: {
                    provider: "razorpay",
                    eventId,
                },
            },
            update: {
                payload: event,
            },
            create: {
                provider: "razorpay",
                eventId,
                type: eventType,
                payload: event,
            },
        });
        try {
            // 4. Dispatch based on event type
            switch (eventType) {
                case "payment.captured":
                case "order.paid": {
                    await this.handlePaymentCaptured(event);
                    break;
                }
                case "payment.authorized": {
                    await this.handlePaymentAuthorized(event);
                    break;
                }
                case "payment.failed": {
                    await this.handlePaymentFailed(event);
                    break;
                }
                case "refund.processed": {
                    await this.handleRefundProcessed(event);
                    break;
                }
                case "refund.failed": {
                    await this.handleRefundFailed(event);
                    break;
                }
                default: {
                    logger.info({ eventType }, "Unhandled event type logged and acknowledged");
                }
            }
            // Mark webhook as processed
            await this.prisma.webhookEvent.update({
                where: { id: webhookRecord.id },
                data: {
                    processedAt: new Date(),
                    error: null,
                },
            });
            return {
                status: "processed",
                eventType,
                eventId,
            };
        }
        catch (err) {
            logger.error({ err, eventId, eventType }, "Failed to process webhook event");
            await this.prisma.webhookEvent.update({
                where: { id: webhookRecord.id },
                data: {
                    error: err.message || "Unknown webhook processing error",
                },
            });
            throw err; // Re-throw to trigger 500 response so Razorpay retries
        }
    }
    async handlePaymentCaptured(event) {
        const paymentEntity = event.payload?.payment?.entity;
        const orderId = paymentEntity?.order_id;
        const paymentId = paymentEntity?.id;
        if (!orderId || !paymentId) {
            logger.warn({ eventPayload: event.payload }, "payment.captured missing order_id or payment_id");
            return;
        }
        const payment = await this.prisma.payment.findUnique({
            where: { providerOrderId: orderId },
        });
        if (!payment) {
            logger.warn({ orderId, paymentId }, "Payment record not found for webhook order");
            return;
        }
        if (Number(paymentEntity.amount) !== payment.amount || paymentEntity.currency !== payment.currency ||
            paymentEntity.status !== "captured") {
            throw new BadRequestError("Captured payment amount, currency, or status does not match the order.");
        }
        // Claim atomically
        await this.paymentsService.confirmPaymentAtomically({
            paymentId: payment.id,
            providerPaymentId: paymentId,
            method: paymentEntity.method || "card",
            rawStatus: paymentEntity.status || "captured",
            actorId: undefined, // System webhook
        });
    }
    async handlePaymentAuthorized(event) {
        const paymentEntity = event.payload?.payment?.entity;
        const paymentId = paymentEntity?.id;
        const orderId = paymentEntity?.order_id;
        const amount = paymentEntity?.amount;
        const currency = paymentEntity?.currency || "INR";
        if (!paymentId || !orderId || !amount)
            return;
        const payment = await this.prisma.payment.findUnique({ where: { providerOrderId: orderId } });
        if (!payment || Number(amount) !== payment.amount || currency !== payment.currency) {
            throw new BadRequestError("Authorized payment does not match a pending checkout order.");
        }
        // Capture payment if not captured
        if (!paymentEntity.captured) {
            const provider = this.providerFactory();
            const captured = await provider.capturePayment(paymentId, payment.amount, payment.currency);
            if (captured.status !== "captured" || !captured.captured ||
                captured.orderId !== orderId ||
                captured.amount !== payment.amount ||
                captured.currency !== payment.currency) {
                throw new BadRequestError("Razorpay did not confirm capture of the authorized payment.");
            }
            await this.paymentsService.confirmPaymentAtomically({
                paymentId: payment.id,
                providerPaymentId: paymentId,
                method: captured.method || paymentEntity.method || "card",
                rawStatus: captured.status,
            });
        }
    }
    async handlePaymentFailed(event) {
        const paymentEntity = event.payload?.payment?.entity;
        const orderId = paymentEntity?.order_id;
        const paymentId = paymentEntity?.id;
        const failureReason = paymentEntity?.error_description || paymentEntity?.error_reason || "Payment declined";
        if (!orderId)
            return;
        const payment = await this.prisma.payment.findUnique({
            where: { providerOrderId: orderId },
        });
        if (payment && (Number(paymentEntity.amount) !== payment.amount ||
            (paymentEntity.currency || "INR") !== payment.currency)) {
            throw new BadRequestError("Failed payment amount or currency does not match the order.");
        }
        // A failed attempt does not close an order that Razorpay still allows to retry.
        if (payment && payment.status === "PENDING" && paymentId) {
            const provider = this.providerFactory();
            let terminal = false;
            let orderStatus = "unknown";
            try {
                const order = await provider.fetchOrder(orderId);
                orderStatus = String(order.status).toLowerCase();
                terminal = TERMINAL_ORDER_STATUSES.has(orderStatus);
            }
            catch (error) {
                if (error?.statusCode !== 404) throw error;
                terminal = true;
                orderStatus = "not_found";
            }
            await this.prisma.$transaction(async (tx) => {
                const updated = await tx.payment.updateMany({
                    where: { id: payment.id, status: "PENDING" },
                    data: {
                        ...(terminal ? { status: "FAILED", checkoutKey: null } : {}),
                        providerPaymentId: paymentId,
                        failureReason,
                        rawStatus: paymentEntity.status || "failed",
                    },
                });
                if (!updated.count) return;
                if (terminal && payment.couponRedemptionId) {
                    await tx.couponRedemption.deleteMany({ where: { id: payment.couponRedemptionId } });
                }
                if (terminal) await tx.notification.create({
                    data: {
                        userId: payment.userId,
                        type: "PAYMENT_FAILED",
                        channel: "IN_APP",
                        title: "Payment failed",
                        body: "Your plan purchase was not completed. You can try again from Membership.",
                        payload: { actionUrl: "/dashboard/membership" },
                        status: "QUEUED",
                    },
                });
                await tx.auditLog.create({
                    data: {
                        action: terminal ? "payment.failed" : "payment.attempt_failed",
                        entity: "Payment",
                        entityId: payment.id,
                        metadata: { reason: failureReason, providerPaymentId: paymentId, orderStatus },
                    },
                });
            });
            logger.info({ paymentId: payment.id, failureReason, orderStatus, terminal }, "Payment attempt failure processed from webhook");
        }
    }
    async handleRefundProcessed(event) {
        const refundEntity = event.payload?.refund?.entity;
        const paymentId = refundEntity?.payment_id;
        const refundId = refundEntity?.id;
        const receipt = refundEntity?.receipt;
        const amountPaise = Number(refundEntity?.amount);
        if (!paymentId || !refundId || !Number.isSafeInteger(amountPaise) || amountPaise <= 0)
            return;
        const payment = await this.prisma.payment.findFirst({
            where: { providerPaymentId: paymentId },
            select: { id: true, amount: true, currency: true },
        });
        if (!payment) {
            logger.warn({ paymentId, refundId }, "Payment not found for refund.processed webhook");
            return;
        }
        if (amountPaise > payment.amount || refundEntity.currency !== payment.currency) {
            throw new BadRequestError("Refund amount or currency does not match the payment.");
        }
        const newStatus = await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${payment.id} FOR UPDATE`;
            let refund = await tx.refund.findUnique({ where: { providerRefundId: refundId } });
            if (refund && refund.paymentId !== payment.id) {
                throw new BadRequestError("Refund ID is associated with a different payment.");
            }
            if (!refund && typeof receipt === "string" && receipt) {
                const byReceipt = await tx.refund.findUnique({ where: { id: receipt } });
                if (byReceipt && byReceipt.paymentId !== payment.id) {
                    throw new BadRequestError("Refund receipt is associated with a different payment.");
                }
                if (byReceipt) refund = byReceipt;
            }
            if (!refund) {
                const pending = await tx.refund.findMany({
                    where: { paymentId: payment.id, amount: amountPaise, status: "PENDING" },
                    orderBy: { createdAt: "asc" },
                    take: 2,
                });
                if (pending.length === 1) refund = pending[0];
                if (pending.length > 1) {
                    throw new BadRequestError("Multiple pending refunds match this gateway event.");
                }
            }
            if (refund) {
                if (refund.amount !== amountPaise) {
                    throw new BadRequestError("Gateway refund amount does not match the refund reservation.");
                }
                await tx.refund.update({
                    where: { id: refund.id },
                    data: { status: "PROCESSED", providerRefundId: refundId },
                });
            }
            else {
                await tx.refund.create({
                    data: {
                        paymentId: payment.id,
                        amount: amountPaise,
                        status: "PROCESSED",
                        providerRefundId: refundId,
                        reason: refundEntity?.notes?.reason || "Refund processed via gateway",
                    },
                });
            }
            const processedRefunds = await tx.refund.findMany({
                where: { paymentId: payment.id, status: "PROCESSED" },
                select: { amount: true },
            });
            const totalRefunded = processedRefunds.reduce((acc, refundItem) => acc + refundItem.amount, 0);
            if (totalRefunded > payment.amount) {
                throw new BadRequestError("Processed refunds exceed the original payment amount.");
            }
            const status = totalRefunded >= payment.amount ? "REFUNDED" : "PARTIALLY_REFUNDED";
            await tx.payment.update({ where: { id: payment.id }, data: { status } });
            await tx.auditLog.create({
                data: {
                    action: "refund.processed",
                    entity: "Payment",
                    entityId: payment.id,
                    metadata: { refundId, amountPaise, newStatus: status },
                },
            });
            return status;
        });
        logger.info({ paymentId: payment.id, refundId, newStatus }, "Refund confirmed via webhook");
    }
    async handleRefundFailed(event) {
        const refundEntity = event.payload?.refund?.entity;
        const paymentId = refundEntity?.payment_id;
        const refundId = refundEntity?.id;
        const receipt = refundEntity?.receipt;
        const amountPaise = Number(refundEntity?.amount);
        if (!paymentId || !refundId || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) return;
        const payment = await this.prisma.payment.findFirst({
            where: { providerPaymentId: paymentId },
            select: { id: true, amount: true, currency: true },
        });
        if (!payment) {
            logger.warn({ paymentId, refundId }, "Payment not found for refund.failed webhook");
            return;
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${payment.id} FOR UPDATE`;
            let refund = await tx.refund.findUnique({ where: { providerRefundId: refundId } });
            if (!refund && typeof receipt === "string" && receipt) {
                refund = await tx.refund.findUnique({ where: { id: receipt } });
            }
            if (!refund) {
                const pending = await tx.refund.findMany({
                    where: { paymentId: payment.id, amount: amountPaise, status: "PENDING" },
                    orderBy: { createdAt: "asc" },
                    take: 2,
                });
                if (pending.length === 1) refund = pending[0];
                if (pending.length > 1) {
                    throw new BadRequestError("Multiple pending refunds match this gateway event.");
                }
            }
            if (refund && refund.paymentId !== payment.id) {
                throw new BadRequestError("Refund ID is associated with a different payment.");
            }
            if (refund && refund.amount !== amountPaise) {
                throw new BadRequestError("Gateway refund amount does not match the refund reservation.");
            }
            if (refundEntity.currency && refundEntity.currency !== payment.currency) {
                throw new BadRequestError("Gateway refund currency does not match the payment.");
            }
            if (amountPaise > payment.amount) {
                throw new BadRequestError("Gateway refund exceeds the original payment amount.");
            }
            if (refund?.status === "PENDING") {
                await tx.refund.update({
                    where: { id: refund.id },
                    data: { status: "FAILED", providerRefundId: refundId },
                });
            }
            const allRefunds = await tx.refund.findMany({
                where: { paymentId: payment.id },
                select: { status: true, amount: true },
            });
            const totalRefunded = allRefunds
                .filter((entry) => entry.status === "PROCESSED")
                .reduce((sum, entry) => sum + entry.amount, 0);
            const status = totalRefunded >= payment.amount
                ? "REFUNDED"
                : totalRefunded > 0
                    ? "PARTIALLY_REFUNDED"
                    : "SUCCEEDED";
            await tx.payment.update({ where: { id: payment.id }, data: { status } });
        });
    }
}
export const paymentsWebhookHandler = new PaymentsWebhookHandler();
