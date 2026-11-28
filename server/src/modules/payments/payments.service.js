import crypto from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { logger } from "../../lib/logger.js";
import { env } from "../../lib/env.js";
import { NotFoundError, PaymentError, UnauthorizedError, } from "../../lib/errors.js";
import { getPaymentProvider } from "./providers/index.js";
import { paymentsRepository } from "./payments.repository.js";
import { subscriptionsRepository } from "../subscriptions/subscriptions.repository.js";
import { subscriptionsService } from "../subscriptions/subscriptions.service.js";
import { couponsService } from "../coupons/coupons.service.js";

const TERMINAL_ORDER_STATUSES = new Set(["closed", "cancelled", "canceled", "expired", "failed"]);

function makeCheckoutKey(userId, planId) {
    return `checkout_${crypto.createHash("sha256").update(`${userId}:${planId}`).digest("hex")}`;
}

function couponCodeFor(payment) {
    return payment.couponRedemption?.coupon?.code?.toUpperCase() || "";
}

export class PaymentsService {
    constructor(dependencies = {}) {
        this.prisma = dependencies.prisma || prisma;
        this.providerFactory = dependencies.providerFactory || getPaymentProvider;
        this.paymentsRepository = dependencies.paymentsRepository || paymentsRepository;
        this.subscriptionsRepository = dependencies.subscriptionsRepository || subscriptionsRepository;
        this.subscriptionsService = dependencies.subscriptionsService || subscriptionsService;
        this.couponsService = dependencies.couponsService || couponsService;
    }

    async acquireCheckoutLock(tx, checkoutKey) {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${checkoutKey}, 0))`;
    }

    async failCheckoutReservation(tx, payment, reason, rawStatus) {
        const failed = await tx.payment.updateMany({
            where: { id: payment.id, status: "PENDING" },
            data: {
                status: "FAILED",
                checkoutKey: null,
                failureReason: reason,
                rawStatus,
            },
        });
        if (failed.count && payment.couponRedemptionId) {
            await tx.couponRedemption.deleteMany({ where: { id: payment.couponRedemptionId } });
        }
        return failed.count > 0;
    }

    async reserveCheckout(input) {
        const { userId, plan, checkoutKey, checkoutReceipt, requestedCoupon } = input;
        try {
            return await this.prisma.$transaction(async (tx) => {
                await this.acquireCheckoutLock(tx, checkoutKey);
                const existing = await tx.payment.findFirst({
                    where: { userId, planId: plan.id, status: "PENDING" },
                    include: { couponRedemption: { include: { coupon: { select: { code: true } } } } },
                    orderBy: { createdAt: "desc" },
                });
                if (existing) {
                    if (couponCodeFor(existing) !== requestedCoupon) {
                        throw new PaymentError("A checkout for this plan is already pending with a different promo code.", 409, "CHECKOUT_ALREADY_PENDING");
                    }
                    return existing;
                }
                const couponRedemption = input.couponId
                    ? await tx.couponRedemption.create({
                        data: { couponId: input.couponId, userId },
                    })
                    : null;
                return tx.payment.create({
                    data: {
                        userId,
                        planId: plan.id,
                        subscriptionId: input.subscriptionId,
                        provider: "RAZORPAY",
                        status: "PENDING",
                        amount: input.amount,
                        taxAmount: input.taxAmount,
                        discountAmount: input.discountAmount,
                        currency: "INR",
                        couponRedemptionId: couponRedemption?.id || null,
                        checkoutKey,
                        checkoutReceipt,
                    },
                    include: { couponRedemption: { include: { coupon: { select: { code: true } } } } },
                });
            }, { maxWait: 5_000, timeout: 15_000 });
        }
        catch (error) {
            if (error?.code !== "P2002") {
                throw error;
            }
            const existing = await this.prisma.payment.findUnique({
                where: { checkoutKey },
                include: { couponRedemption: { include: { coupon: { select: { code: true } } } } },
            });
            if (!existing || existing.status !== "PENDING") {
                throw error;
            }
            if (couponCodeFor(existing) !== requestedCoupon) {
                throw new PaymentError("A checkout for this plan is already pending with a different promo code.", 409, "CHECKOUT_ALREADY_PENDING");
            }
            return existing;
        }
    }

    async getOrCreateCheckoutOrder(paymentId, checkoutKey) {
        const provider = this.providerFactory();
        return this.prisma.$transaction(async (tx) => {
            await this.acquireCheckoutLock(tx, checkoutKey);
            const payment = await tx.payment.findUnique({
                where: { id: paymentId },
                include: { plan: true },
            });
            if (!payment) {
                throw new NotFoundError("Checkout reservation not found.");
            }
            if (payment.status === "SUCCEEDED") {
                return { completed: true, payment };
            }
            if (payment.status !== "PENDING") {
                return { expired: true };
            }

            if (!payment.checkoutKey) {
                await tx.payment.updateMany({
                    where: { id: payment.id, status: "PENDING", checkoutKey: null },
                    data: { checkoutKey },
                });
            }

            let order;
            if (payment.providerOrderId) {
                try {
                    order = await provider.fetchOrder(payment.providerOrderId);
                }
                catch (error) {
                    if (error?.statusCode !== 404) {
                        throw error;
                    }
                    await this.failCheckoutReservation(tx, payment, "Gateway order no longer exists.", "order_not_found");
                    return { expired: true };
                }
            }
            else if (payment.checkoutReceipt) {
                const matches = await provider.findOrdersByReceipt(payment.checkoutReceipt);
                if (matches.length > 1) {
                    throw new PaymentError("Multiple gateway orders share this checkout receipt; manual reconciliation is required.", 409, "DUPLICATE_GATEWAY_ORDERS");
                }
                order = matches[0];
                if (!order) {
                    try {
                        order = await provider.createOrder({
                            amount: payment.amount,
                            currency: payment.currency,
                            receipt: payment.checkoutReceipt,
                            notes: {
                                planId: payment.planId,
                                userId: payment.userId,
                                paymentId: payment.id,
                            },
                        });
                    }
                    catch (error) {
                        const statusCode = Number(error?.statusCode);
                        if (statusCode >= 400 && statusCode < 500 && statusCode !== 408 && statusCode !== 409) {
                            await this.failCheckoutReservation(tx, payment, error.message || "Gateway rejected order creation.", "order_creation_rejected");
                            return { failure: error };
                        }
                        throw error;
                    }
                }
            }
            else {
                await this.failCheckoutReservation(tx, payment, "Checkout reservation has no recoverable gateway order receipt.", "missing_order_receipt");
                return { expired: true };
            }

            if (!order?.id) {
                throw new PaymentError("Razorpay did not return a valid order.", 502, "INVALID_GATEWAY_ORDER");
            }
            if (order.amount !== payment.amount || order.currency !== payment.currency ||
                (payment.checkoutReceipt && order.receipt && order.receipt !== payment.checkoutReceipt)) {
                throw new PaymentError("Razorpay order does not match the reserved checkout.", 502, "ORDER_AMOUNT_MISMATCH");
            }
            if (order.notes?.userId && order.notes.userId !== payment.userId) {
                throw new PaymentError("Razorpay order belongs to a different customer.", 409, "ORDER_OWNER_MISMATCH");
            }
            if (order.notes?.paymentId && order.notes.paymentId !== payment.id) {
                throw new PaymentError("Razorpay order belongs to a different checkout.", 409, "ORDER_CHECKOUT_MISMATCH");
            }

            if (TERMINAL_ORDER_STATUSES.has(String(order.status).toLowerCase())) {
                await this.failCheckoutReservation(tx, payment, `Gateway order is ${order.status}.`, String(order.status).toLowerCase());
                return { expired: true };
            }
            if (String(order.status).toLowerCase() === "paid") {
                const orderPayments = await provider.fetchPaymentsForOrder(order.id);
                const capturedPayment = orderPayments.find((candidate) =>
                    candidate.status === "captured" &&
                    candidate.captured &&
                    candidate.orderId === order.id &&
                    candidate.amount === payment.amount &&
                    candidate.currency === payment.currency
                );
                return { payment, order, capturedPayment, paid: true };
            }
            if (!["created", "attempted"].includes(String(order.status).toLowerCase())) {
                throw new PaymentError("Razorpay returned an unknown order status; the checkout remains reserved for reconciliation.", 409, "UNKNOWN_ORDER_STATUS");
            }

            if (payment.providerOrderId !== order.id) {
                await tx.payment.update({
                    where: { id: payment.id },
                    data: { providerOrderId: order.id },
                });
            }
            return { payment, order };
        }, { maxWait: 5_000, timeout: 60_000 });
    }

    /**
     * Generates a server-verified checkout order.
     * Calculates all proration and promo code discounts server-side.
     */
    async createCheckout(input) {
        const { userId, planId, promoCode, billingInterval } = input;
        // 1. Fetch Plan from database
        const plan = await this.prisma.plan.findUnique({
            where: { id: planId },
        });
        if (!plan || !plan.isActive) {
            throw new NotFoundError("Selected yoga plan is no longer available.");
        }
        if (!Number.isSafeInteger(plan.priceInr) || plan.priceInr < 0) {
            throw new PaymentError("The selected plan has an invalid price.", 400, "INVALID_PLAN_PRICE");
        }
        if (billingInterval && billingInterval !== plan.interval) {
            throw new PaymentError("The selected billing interval does not match this plan.", 400, "INVALID_BILLING_INTERVAL");
        }
        if (plan.type === "CLASS_PACK" && (!Number.isInteger(plan.credits) || plan.credits <= 0)) {
            throw new PaymentError("This class pack is not configured with class credits.", 400, "INVALID_PLAN_CREDITS");
        }
        if (plan.type === "DROP_IN" && plan.credits !== null && plan.credits !== 1) {
            throw new PaymentError("Drop-in plans must provide exactly one class credit.", 400, "INVALID_PLAN_CREDITS");
        }
        if ((plan.type === "CLASS_PACK" || plan.type === "DROP_IN") &&
            (!Number.isInteger(plan.validityDays) || plan.validityDays <= 0)) {
            throw new PaymentError("This class-credit plan has no valid expiry period configured.", 400, "INVALID_PLAN_VALIDITY");
        }
        if (plan.type === "TRIAL" &&
            (!Number.isInteger(plan.trialDays) || plan.trialDays <= 0 ||
             !Number.isInteger(plan.credits) || plan.credits <= 0)) {
            throw new PaymentError("This trial plan has invalid duration or class-credit configuration.", 400, "INVALID_TRIAL_CONFIGURATION");
        }
        if (plan.type === "SUBSCRIPTION" && !["MONTH", "QUARTER", "YEAR"].includes(plan.interval)) {
            throw new PaymentError("This subscription plan has no supported billing interval configured.", 400, "INVALID_BILLING_INTERVAL");
        }
        const checkoutKey = makeCheckoutKey(userId, plan.id);
        const requestedCoupon = promoCode?.trim().toUpperCase() || "";
        const existingPending = await this.prisma.payment.findFirst({
            where: { userId, planId: plan.id, status: "PENDING" },
            include: { couponRedemption: { include: { coupon: { select: { code: true } } } } },
            orderBy: { createdAt: "desc" },
        });
        if (existingPending) {
            if (couponCodeFor(existingPending) !== requestedCoupon) {
                throw new PaymentError("A checkout for this plan is already pending. Complete it or wait for payment status reconciliation before starting another.", 409, "CHECKOUT_ALREADY_PENDING");
            }
            const orderResult = await this.getOrCreateCheckoutOrder(existingPending.id, checkoutKey);
            if (orderResult.expired) {
                throw new PaymentError("The previous checkout has expired. Retry to create a new order.", 409, "CHECKOUT_EXPIRED");
            }
            if (orderResult.failure) {
                throw orderResult.failure;
            }
            if (orderResult.paid) {
                if (!orderResult.capturedPayment) {
                    throw new PaymentError("Gateway reports this order as paid, but its captured payment is not available yet. Retry after reconciliation.", 409, "PAID_ORDER_RECONCILIATION_REQUIRED");
                }
                await this.confirmPaymentAtomically({
                    paymentId: orderResult.payment.id,
                    providerPaymentId: orderResult.capturedPayment.id,
                    method: orderResult.capturedPayment.method || "card",
                    rawStatus: orderResult.capturedPayment.status,
                    actorId: userId,
                });
                return { isZeroCost: true, alreadyCompleted: true, orderId: null, amount: 0, currency: "INR", keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID, planName: plan.name };
            }
            if (orderResult.completed) {
                return { isZeroCost: true, alreadyCompleted: true, orderId: null, amount: 0, currency: "INR", keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID, planName: plan.name };
            }
            return {
                isZeroCost: false,
                orderId: orderResult.order.id,
                amount: orderResult.payment.amount,
                currency: orderResult.payment.currency,
                keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
                planName: plan.name,
            };
        }
        const basePricePaise = plan.priceInr;
        // 2. Compute Proration from active subscription
        const currentSubscription = await this.subscriptionsRepository.findUserActiveSubscription(userId);
        const proration = this.subscriptionsService.calculateProration(currentSubscription, plan);
        let payablePaise = Math.max(0, basePricePaise - proration.proratedCreditPaise);
        // 3. Validate & Apply Promo Code (if supplied)
        let discountPaise = 0;
        let couponId = null;
        if (promoCode && promoCode.trim()) {
            const couponResult = await this.couponsService.validateCoupon({
                code: promoCode,
                planId: plan.id,
                userId,
                grossAmountPaise: payablePaise,
            });
            discountPaise = couponResult.discountAmountPaise;
            couponId = couponResult.couponId;
            payablePaise = Math.max(0, payablePaise - discountPaise);
        }
        // Minimum charge for Razorpay checkout is 100 paise (₹1.00)
        // If payable amount is 0 (Free Trial or 100% coupon), activate directly
        if (payablePaise === 0) {
            const result = await this.prisma.$transaction(async (tx) => {
                await this.acquireCheckoutLock(tx, checkoutKey);
                const existingSubscription = await tx.subscription.findFirst({
                    where: {
                        userId,
                        planId: plan.id,
                        status: { in: ["ACTIVE", "TRIALING"] },
                        currentPeriodEnd: { gt: new Date() },
                    },
                });
                if (existingSubscription) {
                    return { alreadyActive: true };
                }
                const dates = this.subscriptionsService.calculatePeriodDates(plan);
                const isTrial = plan.type === "TRIAL";
                const credits = plan.credits ?? (plan.type === "DROP_IN" ? 1 : null);
                const sub = await this.subscriptionsRepository.createOrUpdateSubscription(tx, {
                    userId,
                    planId: plan.id,
                    status: isTrial ? "TRIALING" : "ACTIVE",
                    currentPeriodStart: dates.start,
                    currentPeriodEnd: dates.end,
                    trialEndsAt: isTrial ? dates.end : null,
                    creditsRemaining: credits,
                    cancelAtPeriodEnd: false,
                });
                // Record coupon redemption if applicable
                if (couponId) {
                    await tx.couponRedemption.create({
                        data: {
                            couponId,
                            userId,
                        },
                    });
                }
                // Log SubscriptionEvent
                await this.subscriptionsRepository.recordSubscriptionEvent(tx, {
                    userId,
                    subscriptionId: sub.id,
                    type: isTrial ? "TRIAL_STARTED" : "UPGRADE",
                    toPlanId: plan.id,
                    metadata: { zeroCost: true, reason: isTrial ? "free_trial" : "100_percent_discount" },
                });
            }, { maxWait: 5_000, timeout: 15_000 });
            return {
                isZeroCost: true,
                alreadyActive: result.alreadyActive || false,
                orderId: null,
                amount: 0,
                currency: "INR",
                keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
                planName: plan.name,
            };
        }
        if (payablePaise < 100) {
            throw new PaymentError("The payable amount must be at least ₹1.00.", 400, "AMOUNT_BELOW_MINIMUM");
        }
        // 4. Calculate implied GST tax (18% inclusive)
        const taxAmountPaise = Math.round((payablePaise * 18) / 118);
        // 5. Generate unique receipt (max 40 chars)
        const checkoutReceipt = `rcpt_${crypto.randomUUID().replaceAll("-", "")}`.slice(0, 40);
        const payment = await this.reserveCheckout({
            userId,
            plan,
            checkoutKey,
            checkoutReceipt,
            requestedCoupon,
            couponId,
            subscriptionId: currentSubscription?.id || null,
            amount: payablePaise,
            taxAmount: taxAmountPaise,
            discountAmount: discountPaise + proration.proratedCreditPaise,
        });
        const orderResult = await this.getOrCreateCheckoutOrder(payment.id, checkoutKey);
        if (orderResult.expired) {
            throw new PaymentError("The previous checkout has expired. Retry to create a new order.", 409, "CHECKOUT_EXPIRED");
        }
        if (orderResult.failure) {
            throw orderResult.failure;
        }
        if (orderResult.paid) {
            if (!orderResult.capturedPayment) {
                throw new PaymentError("Gateway reports this order as paid, but its captured payment is not available yet. Retry after reconciliation.", 409, "PAID_ORDER_RECONCILIATION_REQUIRED");
            }
            await this.confirmPaymentAtomically({
                paymentId: orderResult.payment.id,
                providerPaymentId: orderResult.capturedPayment.id,
                method: orderResult.capturedPayment.method || "card",
                rawStatus: orderResult.capturedPayment.status,
                actorId: userId,
            });
            return { isZeroCost: true, alreadyCompleted: true, orderId: null, amount: 0, currency: "INR", keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID, planName: plan.name };
        }
        if (orderResult.completed) {
            return { isZeroCost: true, alreadyCompleted: true, orderId: null, amount: 0, currency: "INR", keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID, planName: plan.name };
        }
        logger.info({ paymentId: payment.id, orderId: orderResult.order.id, payablePaise, userId }, "Created or recovered checkout order");
        return {
            isZeroCost: false,
            orderId: orderResult.order.id,
            amount: payablePaise,
            currency: "INR",
            keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
            planName: plan.name,
            receipt: payment.checkoutReceipt,
            prorationCredit: proration.proratedCreditPaise,
            discountAmount: discountPaise,
        };
    }
    /**
     * Verifies checkout signature and confirms payment.
     */
    async verifyPayment(input) {
        const { userId, orderId, paymentId, signature } = input;
        // 1. Fetch Payment from DB
        const payment = await this.paymentsRepository.findByOrderId(orderId);
        if (!payment) {
            throw new NotFoundError("Payment order not found.");
        }
        // Strict ownership verification
        if (payment.userId !== userId) {
            logger.warn({ orderId, paymentUserId: payment.userId, callerUserId: userId }, "Payment ownership mismatch");
            throw new UnauthorizedError("You are not authorized to verify this payment.");
        }
        // If already succeeded, return immediately (idempotent)
        if (payment.status === "SUCCEEDED") {
            if (payment.providerPaymentId !== paymentId) {
                throw new PaymentError("This order was already confirmed with a different provider payment.", 409, "PAYMENT_ALREADY_CONFIRMED");
            }
            logger.info({ paymentId: payment.id, orderId }, "Payment already confirmed (idempotent verify)");
            return {
                success: true,
                paymentId: payment.id,
                planName: payment.plan?.name,
                amount: payment.amount,
                status: "SUCCEEDED",
            };
        }
        // 2. Cryptographic signature check
        const provider = this.providerFactory();
        const isValidSignature = provider.verifyCheckoutSignature(orderId, paymentId, signature);
        if (!isValidSignature) {
            logger.error({ orderId, paymentId }, "Razorpay signature verification failed");
            throw new PaymentError("Invalid payment signature verification.", 400, "BAD_SIGNATURE");
        }
        // 3. Confirm the provider payment is for this order and matches its amount.
        const providerPayment = await provider.fetchPayment(paymentId);
        if (providerPayment.id !== paymentId || providerPayment.orderId !== orderId) {
            throw new PaymentError("The payment does not belong to this checkout order.", 400, "ORDER_MISMATCH");
        }
        // Verify amount and currency match stored order
        if (providerPayment.amount !== payment.amount || providerPayment.currency !== payment.currency) {
            logger.error({ storedAmount: payment.amount, providerAmount: providerPayment.amount }, "Payment amount mismatch detected");
            throw new PaymentError("Payment amount discrepancy detected.", 400, "AMOUNT_MISMATCH");
        }
        // If payment is authorized but not yet captured, capture it
        let capturedPayment = providerPayment;
        if (providerPayment.status === "authorized" && !providerPayment.captured) {
            capturedPayment = await provider.capturePayment(paymentId, payment.amount, payment.currency);
        }
        if (capturedPayment.status !== "captured" || !capturedPayment.captured ||
            capturedPayment.orderId !== orderId ||
            capturedPayment.amount !== payment.amount ||
            capturedPayment.currency !== payment.currency) {
            throw new PaymentError("The payment has not been captured by Razorpay.", 402, "PAYMENT_NOT_CAPTURED");
        }
        // 4. Atomically claim & activate subscription
        const confirmedResult = await this.confirmPaymentAtomically({
            paymentId: payment.id,
            providerPaymentId: paymentId,
            method: capturedPayment.method || "card",
            rawStatus: capturedPayment.status,
            actorId: userId,
        });
        return {
            success: true,
            paymentId: payment.id,
            planName: payment.plan?.name,
            amount: payment.amount,
            status: "SUCCEEDED",
            subscriptionId: confirmedResult.subscriptionId,
        };
    }
    async markPaymentFailed(input) {
        const { userId, orderId, paymentId, failureReason } = input;
        const payment = await this.paymentsRepository.findByOrderId(orderId);
        if (!payment) {
            throw new NotFoundError("Payment order not found.");
        }
        if (payment.userId !== userId) {
            throw new UnauthorizedError("You are not authorized to update this payment.");
        }
        if (payment.status !== "PENDING" || !paymentId) {
            return { status: payment.status };
        }
        const provider = this.providerFactory();
        const providerPayment = await provider.fetchPayment(paymentId);
        if (providerPayment.orderId !== orderId ||
            providerPayment.amount !== payment.amount ||
            providerPayment.currency !== payment.currency) {
            throw new PaymentError("The payment does not match this checkout order.", 400, "ORDER_MISMATCH");
        }
        if (providerPayment.status !== "failed") {
            return { status: payment.status };
        }
        const order = await provider.fetchOrder(orderId);
        const terminal = TERMINAL_ORDER_STATUSES.has(String(order.status).toLowerCase());
        const updated = await this.prisma.$transaction(async (tx) => {
            const result = await tx.payment.updateMany({
                where: { id: payment.id, status: "PENDING" },
                data: {
                    ...(terminal ? { status: "FAILED", checkoutKey: null } : {}),
                    providerPaymentId: paymentId,
                    failureReason: failureReason || providerPayment.failureReason || "Payment declined.",
                    rawStatus: "failed",
                },
            });
            if (result.count) {
                if (payment.couponRedemptionId) {
                    if (terminal) {
                        await tx.couponRedemption.deleteMany({ where: { id: payment.couponRedemptionId } });
                    }
                }
                if (terminal) await tx.notification.create({
                    data: {
                        userId,
                        type: "PAYMENT_FAILED",
                        channel: "IN_APP",
                        title: "Payment failed",
                        body: "Your plan purchase was not completed. You can try again from Membership.",
                        payload: { actionUrl: "/dashboard/membership" },
                        status: "QUEUED",
                    },
                });
            }
            return tx.payment.findUnique({ where: { id: payment.id }, select: { status: true } });
        });
        return {
        status: updated.status,
        attemptStatus: "FAILED",
        retryable: !terminal,
        };
    }
    /**
     * Atomic claim and confirmation:
     * Inside a single database transaction, claims the payment, updates the subscription,
     * logs the credit ledger, records the coupon redemption, logs SubscriptionEvent, and AuditLog.
     */
    async confirmPaymentAtomically(input) {
        const { paymentId, providerPaymentId, method, rawStatus, actorId } = input;
        return this.prisma.$transaction(async (tx) => {
            // 1. Fetch payment with lock
            const payment = await tx.payment.findUnique({
                where: { id: paymentId },
                include: { plan: true, user: true },
            });
            if (!payment) {
                throw new NotFoundError("Payment not found");
            }
            // If already succeeded, return existing subscription
            if (payment.status === "SUCCEEDED") {
                if (payment.providerPaymentId !== providerPaymentId) {
                    throw new PaymentError("This order was already confirmed with a different provider payment.", 409, "PAYMENT_ALREADY_CONFIRMED");
                }
                return {
                    paymentId: payment.id,
                    subscriptionId: payment.subscriptionId,
                    alreadyProcessed: true,
                };
            }
            if (payment.status !== "PENDING") {
                throw new PaymentError("This payment cannot be confirmed from its current status.", 409, "INVALID_PAYMENT_STATUS");
            }
            const plan = payment.plan;
            if (!plan) {
                throw new NotFoundError("Plan linked to payment not found");
            }
            // 2. Mark Payment as SUCCEEDED
            const claim = await tx.payment.updateMany({
                where: { id: payment.id, status: "PENDING" },
                data: {
                    status: "SUCCEEDED",
                    checkoutKey: null,
                    providerPaymentId,
                    method,
                    rawStatus,
                    paidAt: new Date(),
                },
            });
            if (!claim.count) {
                const latest = await tx.payment.findUnique({ where: { id: payment.id } });
                if (latest?.status === "SUCCEEDED" && latest.providerPaymentId === providerPaymentId) {
                    return { paymentId: payment.id, subscriptionId: latest.subscriptionId, alreadyProcessed: true };
                }
                if (latest?.status === "SUCCEEDED") {
                    throw new PaymentError("This order was already confirmed with a different provider payment.", 409, "PAYMENT_ALREADY_CONFIRMED");
                }
                throw new PaymentError("This payment was already processed in another request.", 409, "PAYMENT_ALREADY_PROCESSED");
            }
            // 3. Calculate Subscription period
            const dates = this.subscriptionsService.calculatePeriodDates(plan);
            const isCreditPack = plan.type === "CLASS_PACK" || plan.type === "DROP_IN";
            // 4. Create or Update Subscription
            const currentSub = await tx.subscription.findFirst({
                where: { userId: payment.userId },
                orderBy: { createdAt: "desc" },
            });
            const purchasedCredits = plan.type === "DROP_IN" ? (plan.credits ?? 1) : plan.credits;
            const unexpiredCredits = currentSub?.currentPeriodEnd > dates.start
                ? (currentSub.creditsRemaining ?? 0)
                : 0;
            let updatedCredits = isCreditPack
                ? unexpiredCredits + purchasedCredits
                : null;
            const isTrial = plan.type === "TRIAL";
            const subscription = await this.subscriptionsRepository.createOrUpdateSubscription(tx, {
                userId: payment.userId,
                planId: plan.id,
                status: isTrial ? "TRIALING" : "ACTIVE",
                provider: "RAZORPAY",
                providerSubscriptionId: null,
                currentPeriodStart: dates.start,
                currentPeriodEnd: dates.end,
                trialEndsAt: isTrial ? dates.end : null,
                creditsRemaining: updatedCredits,
                cancelAtPeriodEnd: false,
            });
            // Link subscription to payment
            await tx.payment.update({
                where: { id: payment.id },
                data: { subscriptionId: subscription.id },
            });
            // 5. If Class Pack: Write CreditLedger entry
            if (isCreditPack && purchasedCredits) {
                await tx.creditLedger.create({
                    data: {
                        userId: payment.userId,
                        subscriptionId: subscription.id,
                        delta: purchasedCredits,
                        balanceAfter: updatedCredits || purchasedCredits,
                        reason: "PURCHASE",
                        note: `Purchased ${plan.name} (${purchasedCredits} credits)`,
                    },
                });
            }
            // 6. Record SubscriptionEvent
            await this.subscriptionsRepository.recordSubscriptionEvent(tx, {
                subscriptionId: subscription.id,
                userId: payment.userId,
                type: isTrial ? "TRIAL_STARTED" : currentSub ? "UPGRADED" : "CREATED",
                fromPlanId: currentSub?.planId || null,
                toPlanId: plan.id,
                paymentId: payment.id,
                metadata: {
                    amountPaise: payment.amount,
                    method,
                    providerPaymentId,
                },
            });
            // 7. Record AuditLog
            await tx.auditLog.create({
                data: {
                    actorId: actorId || null,
                    action: "payment.succeeded",
                    entity: "Payment",
                    entityId: payment.id,
                    metadata: {
                        amount: payment.amount,
                        planName: plan.name,
                        providerPaymentId,
                        method,
                    },
                },
            });
            await tx.notification.create({
                data: {
                    userId: payment.userId,
                    type: "PAYMENT_SUCCEEDED",
                    channel: "IN_APP",
                    title: "Payment successful",
                    body: `${plan.name} is now active on your account.`,
                    payload: { actionUrl: "/dashboard/membership", paymentId: payment.id },
                    status: "QUEUED",
                },
            });
            logger.info({ paymentId: payment.id, subscriptionId: subscription.id, planName: plan.name }, "Payment claimed and subscription activated atomically");
            return {
                paymentId: payment.id,
                subscriptionId: subscription.id,
                alreadyProcessed: false,
            };
        });
    }
}
export const paymentsService = new PaymentsService();
