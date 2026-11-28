import assert from "node:assert/strict";
import test from "node:test";
import { PaymentsWebhookHandler } from "./payments.webhook.js";

test("rejects an invalid webhook signature before reading or writing webhook state", async () => {
    let databaseCalls = 0;
    const handler = new PaymentsWebhookHandler({
        env: { RAZORPAY_WEBHOOK_SECRET: "test-secret" },
        providerFactory: () => ({
            verifyWebhookSignature: () => false,
        }),
        prisma: {
            webhookEvent: {
                findUnique: async () => {
                    databaseCalls += 1;
                    return null;
                },
            },
        },
    });

    await assert.rejects(
        handler.handleWebhook('{"event":"payment.captured"}', "invalid-signature"),
        /Invalid webhook signature/
    );
    assert.equal(databaseCalls, 0);
});

test("acknowledges a previously processed webhook event without dispatching it twice", async () => {
    let writeCalls = 0;
    const handler = new PaymentsWebhookHandler({
        env: { RAZORPAY_WEBHOOK_SECRET: "test-secret" },
        providerFactory: () => ({
            verifyWebhookSignature: () => true,
        }),
        prisma: {
            webhookEvent: {
                findUnique: async () => ({ processedAt: new Date() }),
                upsert: async () => {
                    writeCalls += 1;
                    throw new Error("A processed event must not be written again.");
                },
            },
        },
    });

    const result = await handler.handleWebhook(
        '{"event":"payment.captured","id":"event-1"}',
        "valid-signature"
    );

    assert.equal(result.status, "skipped");
    assert.equal(result.eventId, "event-1");
    assert.equal(writeCalls, 0);
});
