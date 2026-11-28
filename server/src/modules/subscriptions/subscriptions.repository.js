import { prisma } from "../../lib/prisma.js";
export class SubscriptionsRepository {
    async findUserActiveSubscription(userId) {
        return prisma.subscription.findFirst({
            where: {
                userId,
                status: { in: ["ACTIVE", "TRIALING", "PAUSED", "PAST_DUE"] },
            },
            include: {
                plan: true,
            },
            orderBy: { createdAt: "desc" },
        });
    }
    async findSubscriptionById(id) {
        return prisma.subscription.findUnique({
            where: { id },
            include: { plan: true },
        });
    }
    async createOrUpdateSubscription(tx, data) {
        // Check if an existing subscription row can be updated
        const existing = await tx.subscription.findFirst({
            where: { userId: data.userId },
            orderBy: { createdAt: "desc" },
        });
        if (existing) {
            return tx.subscription.update({
                where: { id: existing.id },
                data: {
                    planId: data.planId,
                    status: data.status,
                    provider: data.provider,
                    providerSubscriptionId: data.providerSubscriptionId,
                    currentPeriodStart: data.currentPeriodStart,
                    currentPeriodEnd: data.currentPeriodEnd,
                    trialEndsAt: data.trialEndsAt,
                    creditsRemaining: data.creditsRemaining,
                    cancelAtPeriodEnd: data.cancelAtPeriodEnd ?? false,
                    failedPaymentCount: 0,
                },
            });
        }
        return tx.subscription.create({
            data: {
                userId: data.userId,
                planId: data.planId,
                status: data.status,
                provider: data.provider,
                providerSubscriptionId: data.providerSubscriptionId,
                currentPeriodStart: data.currentPeriodStart,
                currentPeriodEnd: data.currentPeriodEnd,
                trialEndsAt: data.trialEndsAt,
                creditsRemaining: data.creditsRemaining,
                cancelAtPeriodEnd: data.cancelAtPeriodEnd ?? false,
            },
        });
    }
    async recordSubscriptionEvent(tx, data) {
        return tx.subscriptionEvent.create({
            data: {
                subscriptionId: data.subscriptionId,
                userId: data.userId,
                type: data.type,
                fromPlanId: data.fromPlanId,
                toPlanId: data.toPlanId,
                paymentId: data.paymentId,
                metadata: data.metadata,
            },
        });
    }
}
export const subscriptionsRepository = new SubscriptionsRepository();
