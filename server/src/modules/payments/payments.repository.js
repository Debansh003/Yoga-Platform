import { prisma } from "../../lib/prisma.js";
export class PaymentsRepository {
    async createPendingPayment(data, tx) {
        const db = tx || prisma;
        return db.payment.create({
            data: {
                userId: data.userId,
                planId: data.planId,
                subscriptionId: data.subscriptionId,
                provider: data.provider,
                providerOrderId: data.providerOrderId,
                couponRedemptionId: data.couponRedemptionId || null,
                status: "PENDING",
                amount: data.amount,
                taxAmount: data.taxAmount,
                discountAmount: data.discountAmount,
                currency: data.currency || "INR",
            },
        });
    }
    async findByOrderId(orderId) {
        return prisma.payment.findUnique({
            where: { providerOrderId: orderId },
            include: {
                plan: true,
                user: true,
                subscription: true,
            },
        });
    }
    async findById(id) {
        return prisma.payment.findUnique({
            where: { id },
            include: {
                plan: true,
                user: true,
                subscription: true,
                refunds: true,
                couponRedemption: { include: { coupon: true } },
            },
        });
    }
    async listUserPayments(userId, limit = 20, cursor) {
        return prisma.payment.findMany({
            where: { userId },
            orderBy: { createdAt: "desc" },
            take: limit,
            skip: cursor ? 1 : 0,
            cursor: cursor ? { id: cursor } : undefined,
            include: {
                plan: { select: { name: true, interval: true, type: true } },
                refunds: { select: { amount: true, status: true, createdAt: true } },
            },
        });
    }
    async findPendingPaymentsOlderThan(cutoffDate) {
        return prisma.payment.findMany({
            where: {
                status: "PENDING",
                createdAt: { lte: cutoffDate },
            },
            take: 50,
            include: { plan: true },
        });
    }
}
export const paymentsRepository = new PaymentsRepository();
