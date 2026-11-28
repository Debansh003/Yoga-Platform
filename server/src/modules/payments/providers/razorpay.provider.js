import Razorpay from "razorpay";
import { logger } from "../../../lib/logger.js";
import { PaymentError } from "../../../lib/errors.js";
import { verifyCheckoutSignature as pureVerifyCheckout, verifyWebhookSignature as pureVerifyWebhook, } from "./razorpay.signature.js";
export class RazorpayProvider {
    client;
    keyId;
    keySecret;
    webhookSecret;
    mode;
    constructor(config) {
        this.keyId = config.keyId;
        this.keySecret = config.keySecret;
        this.webhookSecret = config.webhookSecret;
        this.mode = config.keyId.startsWith("rzp_test_") ? "TEST" : "LIVE";
        // Non-production test key security guard
        if (config.environment !== "production") {
            if (!this.keyId.startsWith("rzp_test_")) {
                const msg = `FATAL SECURITY GUARD: Live Razorpay key detected in ${config.environment}. Non-production environments must use test keys starting with 'rzp_test_'`;
                logger.error({ environment: config.environment }, msg);
                throw new PaymentError(msg, 500, "INVALID_TEST_CREDENTIALS");
            }
        }
        else if (this.mode === "TEST") {
            logger.warn("Razorpay provider initialized with TEST mode credentials in PRODUCTION");
        }
        this.client = new Razorpay({
            key_id: this.keyId,
            key_secret: this.keySecret,
        });
        logger.info({ provider: "RAZORPAY", mode: this.mode }, "Razorpay Payment Provider initialized");
    }
    getMode() {
        return this.mode;
    }
    async createOrder(input) {
        try {
            logger.info({ amount: input.amount, currency: input.currency || "INR", receipt: input.receipt }, "Creating Razorpay order");
            // Amount must be integer in paise
            const options = {
                amount: Math.round(input.amount),
                currency: input.currency || "INR",
                receipt: input.receipt.slice(0, 40),
                notes: input.notes || {},
            };
            const order = await this.client.orders.create(options);
            return {
                id: order.id,
                amount: Number(order.amount),
                currency: order.currency,
                receipt: String(order.receipt || input.receipt),
                status: order.status || "created",
                createdAt: Number(order.created_at),
            };
        }
        catch (err) {
            const errorObj = err;
            if (errorObj.statusCode === 401) {
                const msg = "Razorpay authentication failed. Verify the configured API key in the server environment.";
                logger.error({ mode: this.mode }, msg);
                throw new PaymentError(msg, 401, "INVALID_CREDENTIALS");
            }
            const message = errorObj.description || errorObj.message || "Failed to create Razorpay order";
            logger.error({ err, receipt: input.receipt }, "Razorpay createOrder error");
            throw new PaymentError(message, errorObj.statusCode || 502, "ORDER_CREATION_FAILED");
        }
    }
    async findOrdersByReceipt(receipt) {
        try {
            const result = await this.client.orders.all({ receipt, count: 100 });
            return (result.items || []).map((order) => ({
                id: order.id,
                amount: Number(order.amount),
                currency: order.currency,
                receipt: order.receipt || null,
                status: order.status || "created",
                notes: order.notes || {},
                createdAt: Number(order.created_at),
            }));
        }
        catch (err) {
            const errorObj = err;
            const message = errorObj.description || errorObj.message || "Failed to look up Razorpay order receipt";
            logger.error({ err, receipt }, "Razorpay order lookup error");
            throw new PaymentError(message, errorObj.statusCode || 502, "ORDER_LOOKUP_FAILED");
        }
    }
    async fetchOrder(orderId) {
        try {
            const order = await this.client.orders.fetch(orderId);
            return {
                id: order.id,
                amount: Number(order.amount),
                currency: order.currency,
                receipt: order.receipt || null,
                status: order.status || "created",
                notes: order.notes || {},
                createdAt: Number(order.created_at),
            };
        }
        catch (err) {
            const errorObj = err;
            const message = errorObj.description || errorObj.message || "Failed to fetch Razorpay order";
            logger.error({ err, orderId }, "Razorpay fetchOrder error");
            throw new PaymentError(message, errorObj.statusCode || 502, "ORDER_FETCH_FAILED");
        }
    }
    async fetchPaymentsForOrder(orderId) {
        try {
            const result = await this.client.orders.fetchPayments(orderId);
            return (result.items || []).map((payment) => ({
                id: payment.id,
                orderId: payment.order_id || orderId,
                amount: Number(payment.amount),
                currency: payment.currency,
                status: payment.status || "created",
                method: payment.method,
                captured: Boolean(payment.captured),
                failureReason: payment.error_description || null,
            }));
        }
        catch (err) {
            const errorObj = err;
            const message = errorObj.description || errorObj.message || "Failed to fetch Razorpay order payments";
            logger.error({ err, orderId }, "Razorpay fetch order payments error");
            throw new PaymentError(message, errorObj.statusCode || 502, "ORDER_PAYMENTS_FETCH_FAILED");
        }
    }
    async fetchPayment(paymentId) {
        try {
            const payment = await this.client.payments.fetch(paymentId);
            return {
                id: payment.id,
                orderId: payment.order_id || null,
                amount: Number(payment.amount),
                currency: payment.currency,
                status: payment.status || "created",
                method: payment.method,
                email: payment.email,
                contact: payment.contact,
                captured: Boolean(payment.captured),
                failureReason: payment.error_description || null,
                raw: payment,
            };
        }
        catch (err) {
            const errorObj = err;
            const message = errorObj.description || errorObj.message || "Failed to fetch Razorpay payment";
            logger.error({ err, paymentId }, "Razorpay fetchPayment error");
            throw new PaymentError(message, errorObj.statusCode || 502, "PAYMENT_FETCH_FAILED");
        }
    }
    async capturePayment(paymentId, amount, currency = "INR") {
        try {
            const payment = await this.client.payments.capture(paymentId, Math.round(amount), currency);
            return {
                id: payment.id,
                orderId: payment.order_id || null,
                amount: Number(payment.amount),
                currency: payment.currency,
                status: payment.status || "captured",
                method: payment.method,
                email: payment.email,
                contact: payment.contact,
                captured: Boolean(payment.captured),
                failureReason: payment.error_description || null,
                raw: payment,
            };
        }
        catch (err) {
            const errorObj = err;
            const message = errorObj.description || errorObj.message || "Failed to capture Razorpay payment";
            logger.error({ err, paymentId, amount }, "Razorpay capturePayment error");
            throw new PaymentError(message, errorObj.statusCode || 502, "PAYMENT_CAPTURE_FAILED");
        }
    }
    async refundPayment(input) {
        try {
            logger.info({ paymentId: input.paymentId, amount: input.amount }, "Issuing Razorpay refund");
            const options = {};
            if (input.amount) {
                options.amount = Math.round(input.amount);
            }
            if (input.notes) {
                options.notes = input.notes;
            }
            if (input.receipt) {
                options.receipt = input.receipt.slice(0, 40);
            }
            const refund = await this.client.payments.refund(input.paymentId, options);
            return {
                id: refund.id,
                paymentId: refund.payment_id,
                amount: Number(refund.amount),
                currency: refund.currency,
                status: refund.status || "pending",
                receipt: refund.receipt || null,
                createdAt: Number(refund.created_at),
            };
        }
        catch (err) {
            const errorObj = err;
            const message = errorObj.description || errorObj.message || "Failed to issue Razorpay refund";
            logger.error({ err, paymentId: input.paymentId }, "Razorpay refundPayment error");
            throw new PaymentError(message, errorObj.statusCode || 502, "REFUND_FAILED");
        }
    }
    async fetchRefunds(paymentId) {
        try {
            const refunds = [];
            for (let skip = 0;; skip += 100) {
                const result = await this.client.refunds.all({ payment_id: paymentId, count: 100, skip });
                const items = result.items || [];
                refunds.push(...items.map((refund) => ({
                    id: refund.id,
                    paymentId: refund.payment_id,
                    amount: Number(refund.amount),
                    currency: refund.currency,
                    status: refund.status || "pending",
                    receipt: refund.receipt || null,
                    createdAt: Number(refund.created_at),
                })));
                if (items.length < 100) break;
            }
            return refunds;
        }
        catch (err) {
            const errorObj = err;
            const message = errorObj.description || errorObj.message || "Failed to fetch Razorpay refunds";
            logger.error({ err, paymentId }, "Razorpay fetch refunds error");
            throw new PaymentError(message, errorObj.statusCode || 502, "REFUNDS_FETCH_FAILED");
        }
    }
    verifyCheckoutSignature(orderId, paymentId, signature) {
        return pureVerifyCheckout(orderId, paymentId, signature, this.keySecret);
    }
    verifyWebhookSignature(rawBody, signature, secret) {
        return pureVerifyWebhook(rawBody, signature, secret || this.webhookSecret);
    }
}
