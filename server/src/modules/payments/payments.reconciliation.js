import { prisma } from "../../lib/prisma.js";
import { logger } from "../../lib/logger.js";
import { getPaymentProvider } from "./providers/index.js";
import { paymentsService } from "./payments.service.js";

const TERMINAL_ORDER_STATUSES = new Set(["closed", "cancelled", "canceled", "expired", "failed"]);
const REFUND_RECONCILIATION_GRACE_MINUTES = 10;

function paymentStatusForRefunds(refunds, paymentAmount) {
    const refunded = refunds
        .filter((refund) => refund.status === "PROCESSED")
        .reduce((sum, refund) => sum + refund.amount, 0);
    return refunded >= paymentAmount
        ? "REFUNDED"
        : refunded > 0
            ? "PARTIALLY_REFUNDED"
            : "SUCCEEDED";
}

function refundStatusFromProvider(status) {
    return status === "processed"
        ? "PROCESSED"
        : status === "failed"
            ? "FAILED"
            : "PENDING";
}

export class PaymentsReconciliationService {
    /**
     * Reconciles pending payments and refunds against Razorpay.
     */
    async reconcilePendingPayments(olderThanMinutes = 30) {
        const cutoffDate = new Date(Date.now() - olderThanMinutes * 60 * 1000);
        const pendingPayments = await prisma.payment.findMany({
            where: {
                status: "PENDING",
                createdAt: { lte: cutoffDate },
            },
            take: 50,
        });
        const summary = {
            checkedCount: pendingPayments.length,
            confirmedCount: 0,
            failedCount: 0,
            errorsCount: 0,
            refundsCheckedCount: 0,
            refundsProcessedCount: 0,
            refundsFailedCount: 0,
            refundErrorsCount: 0,
        };
        const provider = getPaymentProvider();

        for (const payment of pendingPayments) {
            try {
                const result = await this.reconcilePayment(payment, provider);
                if (result === "confirmed") summary.confirmedCount += 1;
                if (result === "failed") summary.failedCount += 1;
            }
            catch (err) {
                logger.error({ err, paymentId: payment.id }, "Error reconciling payment");
                summary.errorsCount += 1;
            }
        }

        const refundSummary = await this.reconcilePendingRefunds(provider);
        summary.refundsCheckedCount = refundSummary.checkedCount;
        summary.refundsProcessedCount = refundSummary.processedCount;
        summary.refundsFailedCount = refundSummary.failedCount;
        summary.refundErrorsCount = refundSummary.errorsCount;
        logger.info(summary, "Payment and refund reconciliation run completed");
        return summary;
    }

    async reconcilePayment(payment, provider) {
        let order;
        let orderId = payment.providerOrderId;
        if (orderId) {
            try {
                order = await provider.fetchOrder(orderId);
            }
            catch (error) {
                if (error?.statusCode !== 404) throw error;
                await this.markFailed(payment, "Gateway order no longer exists.");
                return "failed";
            }
        }
        else if (payment.checkoutReceipt) {
            const matches = await provider.findOrdersByReceipt(payment.checkoutReceipt);
            if (matches.length > 1) {
                throw new Error("Multiple gateway orders share the checkout receipt.");
            }
            order = matches[0];
            if (!order) {
                if (payment.createdAt <= new Date(Date.now() - 2 * 60 * 60 * 1000)) {
                    await this.markFailed(payment, "No gateway order was found for this checkout reservation.");
                    return "failed";
                }
                return "pending";
            }
            orderId = order.id;
            if (order.amount !== payment.amount ||
                order.currency !== payment.currency ||
                (order.receipt && order.receipt !== payment.checkoutReceipt)) {
                throw new Error("Recovered gateway order does not match the checkout reservation.");
            }
            const attached = await prisma.payment.updateMany({
                where: {
                    id: payment.id,
                    status: "PENDING",
                    providerOrderId: null,
                    checkoutReceipt: payment.checkoutReceipt,
                },
                data: { providerOrderId: orderId },
            });
            if (!attached.count) return "pending";
        }
        else {
            if (payment.createdAt <= new Date(Date.now() - 2 * 60 * 60 * 1000)) {
                await this.markFailed(payment, "Checkout reservation has no recoverable gateway order.");
                return "failed";
            }
            return "pending";
        }

        if (!orderId || !order || order.amount !== payment.amount || order.currency !== payment.currency ||
            (payment.checkoutReceipt && order.receipt && order.receipt !== payment.checkoutReceipt)) {
            throw new Error("Gateway order does not match the local payment.");
        }
        if (order.notes?.userId && order.notes.userId !== payment.userId) {
            throw new Error("Gateway order belongs to a different customer.");
        }
        if (order.notes?.paymentId && order.notes.paymentId !== payment.id) {
            throw new Error("Gateway order belongs to a different checkout.");
        }

        if (payment.providerPaymentId) {
            const providerPayment = await provider.fetchPayment(payment.providerPaymentId);
            if (providerPayment.orderId !== orderId ||
                providerPayment.amount !== payment.amount ||
                providerPayment.currency !== payment.currency) {
                throw new Error("Gateway payment does not match the local order.");
            }
            if (providerPayment.status === "captured" && providerPayment.captured) {
                await paymentsService.confirmPaymentAtomically({
                    paymentId: payment.id,
                    providerPaymentId: providerPayment.id,
                    method: providerPayment.method || "card",
                    rawStatus: providerPayment.status,
                    actorId: undefined,
                });
                return "confirmed";
            }
        }

        const orderStatus = String(order.status).toLowerCase();
        if (orderStatus === "paid") {
            const payments = await provider.fetchPaymentsForOrder(orderId);
            const captured = payments.find((candidate) =>
                candidate.status === "captured" &&
                candidate.captured &&
                candidate.orderId === orderId &&
                candidate.amount === payment.amount &&
                candidate.currency === payment.currency
            );
            if (captured) {
                await paymentsService.confirmPaymentAtomically({
                    paymentId: payment.id,
                    providerPaymentId: captured.id,
                    method: captured.method || "card",
                    rawStatus: captured.status,
                    actorId: undefined,
                });
                return "confirmed";
            }
            return "pending";
        }
        if (TERMINAL_ORDER_STATUSES.has(orderStatus)) {
            await this.markFailed(payment, `Gateway order is ${order.status}.`);
            return "failed";
        }
        if (!["created", "attempted"].includes(orderStatus)) {
            throw new Error(`Unknown gateway order status '${order.status}'.`);
        }
        return "pending";
    }

    async reconcilePendingRefunds(provider = getPaymentProvider()) {
        const cutoffDate = new Date(Date.now() - REFUND_RECONCILIATION_GRACE_MINUTES * 60 * 1000);
        const pendingRefunds = await prisma.refund.findMany({
            where: {
                status: "PENDING",
                createdAt: { lte: cutoffDate },
            },
            take: 50,
            include: { payment: true },
        });
        const summary = {
            checkedCount: pendingRefunds.length,
            processedCount: 0,
            failedCount: 0,
            pendingCount: 0,
            errorsCount: 0,
        };

        for (const refund of pendingRefunds) {
            try {
                const payment = refund.payment;
                if (!payment?.providerPaymentId) {
                    throw new Error("Refund payment has no gateway payment ID.");
                }
                const matches = (await provider.fetchRefunds(payment.providerPaymentId)).filter((candidate) =>
                    candidate.receipt === refund.id ||
                    candidate.id === refund.providerRefundId ||
                    (refund.providerRefundId?.startsWith("pending_") &&
                        candidate.amount === refund.amount &&
                        Number.isFinite(candidate.createdAt) &&
                        candidate.createdAt * 1000 >= refund.createdAt.getTime() - 2 * 60 * 1000)
                );
                if (matches.length > 1) {
                    throw new Error("Multiple gateway refunds match the local reservation.");
                }

                const providerRefund = matches[0] || null;
                if (providerRefund &&
                    (providerRefund.paymentId !== payment.providerPaymentId ||
                        providerRefund.amount !== refund.amount ||
                        providerRefund.currency !== payment.currency)) {
                    throw new Error("Gateway refund does not match the local reservation.");
                }
                if (!providerRefund) {
                    summary.pendingCount += 1;
                    logger.warn({ paymentId: payment.id, refundId: refund.id }, "No matching gateway refund found; reservation remains pending");
                    continue;
                }
                const nextStatus = refundStatusFromProvider(providerRefund.status);

                const updated = await prisma.$transaction(async (tx) => {
                    await tx.$queryRaw`SELECT "id" FROM "Payment" WHERE "id" = ${payment.id} FOR UPDATE`;
                    const current = await tx.refund.findUnique({ where: { id: refund.id } });
                    if (!current || current.status !== "PENDING") return null;
                    const updatedRefund = await tx.refund.update({
                        where: { id: current.id },
                        data: {
                            status: nextStatus,
                            ...(providerRefund?.id ? { providerRefundId: providerRefund.id } : {}),
                        },
                    });
                    const currentPayment = await tx.payment.findUnique({
                        where: { id: payment.id },
                        include: { refunds: true },
                    });
                    const paymentStatus = paymentStatusForRefunds(currentPayment.refunds, currentPayment.amount);
                    await tx.payment.update({
                        where: { id: payment.id },
                        data: { status: paymentStatus },
                    });
                    await tx.auditLog.create({
                        data: {
                            action: "refund.reconciled",
                            entity: "Payment",
                            entityId: payment.id,
                            metadata: {
                                refundId: updatedRefund.id,
                                providerRefundId: updatedRefund.providerRefundId,
                                refundStatus: nextStatus,
                                paymentStatus,
                            },
                        },
                    });
                    return updatedRefund;
                });
                if (updated?.status === "PROCESSED") summary.processedCount += 1;
                if (updated?.status === "FAILED") summary.failedCount += 1;
                if (updated?.status === "PENDING") summary.pendingCount += 1;
            }
            catch (err) {
                logger.error({ err, refundId: refund.id }, "Error reconciling refund");
                summary.errorsCount += 1;
            }
        }
        return summary;
    }

    async markFailed(payment, failureReason) {
        await prisma.$transaction(async (tx) => {
            const result = await tx.payment.updateMany({
                where: { id: payment.id, status: "PENDING" },
                data: {
                    status: "FAILED",
                    checkoutKey: null,
                    failureReason,
                    rawStatus: "failed",
                },
            });
            if (!result.count) return;
            if (payment.couponRedemptionId) {
                await tx.couponRedemption.deleteMany({ where: { id: payment.couponRedemptionId } });
            }
            await tx.notification.create({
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
        });
    }
}

export const paymentsReconciliationService = new PaymentsReconciliationService();
