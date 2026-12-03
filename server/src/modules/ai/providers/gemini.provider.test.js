import assert from "node:assert/strict";
import test from "node:test";
import { GoogleGenAI } from "@google/genai";
import { GeminiProvider } from "./gemini.provider.js";

const studentContext = {
    studentName: "Asha Rao",
    experienceLevel: "BEGINNER",
    activePlanName: "Monthly Practice",
    creditsRemaining: 2,
    upcomingBookings: [],
    availableClasses: [
        {
            id: "class-actual-1",
            title: "Gentle Hatha",
            style: "HATHA",
            level: "BEGINNER",
            durationMin: 45,
            instructorName: "Mira",
        },
    ],
};

function createMockSdk(responseOrError) {
    const captured = { options: null, request: null };
    class MockGoogleGenAI {
        constructor(options) {
            captured.options = options;
            this.models = {
                generateContent: async (request) => {
                    captured.request = request;
                    if (responseOrError instanceof Error) {
                        throw responseOrError;
                    }
                    return responseOrError;
                },
            };
        }
    }

    return { GoogleGenAIClass: MockGoogleGenAI, captured };
}

function assistantInput() {
    return {
        userMessage: "Please suggest a gentle class.",
        studentContext,
        conversationHistory: [
            { role: "user", content: "I am new to yoga." },
            { role: "assistant", content: "Start with a gentle practice." },
            { role: "user", content: "Can you recommend a class?" },
        ],
    };
}

test("sends the configured environment model and actual student context to the GenAI SDK", async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    const previousModel = process.env.GEMINI_MODEL;
    process.env.GEMINI_API_KEY = "test-key-not-a-real-credential";
    process.env.GEMINI_MODEL = "gemini-3.1-flash-lite";

    try {
        const captured = { options: null, request: null };
        class InterceptedGoogleGenAI extends GoogleGenAI {
            constructor(options) {
                super(options);
                captured.options = options;
                this.models.generateContent = async (request) => {
                    captured.request = request;
                    return { text: "Try Gentle Hatha with Mira." };
                };
            }
        }

        const provider = new GeminiProvider({
            GoogleGenAIClass: InterceptedGoogleGenAI,
        });
        const result = await provider.generateReply(assistantInput());

        assert.equal(captured.options.apiKey, "test-key-not-a-real-credential");
        assert.equal(captured.options.httpOptions.timeout, 25_000);
        assert.equal(captured.options.httpOptions.retryOptions.attempts, 1);
        assert.equal(captured.request.model, "gemini-3.1-flash-lite");
        assert.equal(captured.request.contents.at(-1).parts[0].text, assistantInput().userMessage);
        assert.equal(captured.request.contents[0].parts[0].text, "I am new to yoga.");
        assert.equal(captured.request.contents[1].role, "model");
        assert.match(captured.request.config.systemInstruction, /Asha Rao/);
        assert.match(captured.request.config.systemInstruction, /Gentle Hatha/);
        assert.equal(result.reply, "Try Gentle Hatha with Mira.");
        assert.equal(result.modelUsed, "gemini-3.1-flash-lite");
        assert.equal(result.source, "gemini");
        assert.deepEqual(result.suggestedClasses.map((item) => item.id), ["class-actual-1"]);
    } finally {
        if (previousKey === undefined) {
            delete process.env.GEMINI_API_KEY;
        } else {
            process.env.GEMINI_API_KEY = previousKey;
        }

        if (previousModel === undefined) {
            delete process.env.GEMINI_MODEL;
        } else {
            process.env.GEMINI_MODEL = previousModel;
        }
    }
});

test("fails explicitly when the Gemini API key is missing", async () => {
    const { GoogleGenAIClass } = createMockSdk({ text: "unreachable" });
    const provider = new GeminiProvider({
        GoogleGenAIClass,
        config: {
            apiKey: "",
            model: "gemini-3.8-flash",
            isConfigured: () => false,
        },
    });

    await assert.rejects(provider.generateReply(assistantInput()), {
        code: "AI_NOT_CONFIGURED",
        statusCode: 503,
    });
});

test("rejects empty model output instead of returning a fallback response", async () => {
    const { GoogleGenAIClass } = createMockSdk({ text: "  " });
    const provider = new GeminiProvider({
        GoogleGenAIClass,
        config: {
            apiKey: "test-key",
            model: "gemini-3.8-flash",
            temperature: 0.7,
            topP: 0.95,
            topK: 40,
            maxOutputTokens: 1200,
            isConfigured: () => true,
        },
    });

    await assert.rejects(provider.generateReply(assistantInput()), {
        code: "AI_EMPTY_RESPONSE",
        statusCode: 502,
    });
});

test("maps quota and network failures to explicit service errors", async (t) => {
    await t.test("quota", async () => {
        const quotaError = Object.assign(new Error("Quota exceeded"), { status: 429, code: "RESOURCE_EXHAUSTED" });
        const { GoogleGenAIClass } = createMockSdk(quotaError);
        const provider = new GeminiProvider({
            GoogleGenAIClass,
            config: {
                apiKey: "test-key",
                model: "gemini-3.8-flash",
                temperature: 0.7,
                topP: 0.95,
                topK: 40,
                maxOutputTokens: 1200,
                isConfigured: () => true,
            },
        });

        await assert.rejects(provider.generateReply(assistantInput()), {
            code: "AI_QUOTA_EXCEEDED",
            statusCode: 503,
        });
    });

    await t.test("rate limit", async () => {
        const rateLimitError = Object.assign(new Error("Too many requests"), { status: 429 });
        const { GoogleGenAIClass } = createMockSdk(rateLimitError);
        const provider = new GeminiProvider({
            GoogleGenAIClass,
            config: {
                apiKey: "test-key", model: "gemini-3.8-flash", temperature: 0.7,
                topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
            },
        });

        await assert.rejects(provider.generateReply(assistantInput()), {
            code: "AI_RATE_LIMITED",
            statusCode: 503,
        });
    });

    await t.test("provider unavailable", async () => {
        const unavailableError = Object.assign(new Error("service unavailable"), { status: 503 });
        const { GoogleGenAIClass } = createMockSdk(unavailableError);
        const provider = new GeminiProvider({
            GoogleGenAIClass,
            config: {
                apiKey: "test-key", model: "gemini-3.8-flash", temperature: 0.7,
                topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
            },
        });

        await assert.rejects(provider.generateReply(assistantInput()), {
            code: "AI_PROVIDER_UNAVAILABLE",
            statusCode: 503,
        });
    });

    await t.test("permission denied", async () => {
        const forbiddenError = Object.assign(new Error("permission denied"), { status: 403 });
        const { GoogleGenAIClass } = createMockSdk(forbiddenError);
        const provider = new GeminiProvider({
            GoogleGenAIClass,
            config: {
                apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
                temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
            },
        });

        await assert.rejects(provider.generateReply(assistantInput()), {
            code: "AI_PROVIDER_FORBIDDEN",
            statusCode: 502,
            message: "The AI service project does not have access to this model. Please contact support.",
        });
    });

    await t.test("network", async () => {
        const networkError = new Error("fetch failed");
        const { GoogleGenAIClass } = createMockSdk(networkError);
        const provider = new GeminiProvider({
            GoogleGenAIClass,
            config: {
                apiKey: "test-key",
                model: "gemini-3.8-flash",
                temperature: 0.7,
                topP: 0.95,
                topK: 40,
                maxOutputTokens: 1200,
                isConfigured: () => true,
            },
        });

        await assert.rejects(provider.generateReply(assistantInput()), {
            code: "AI_NETWORK_ERROR",
            statusCode: 503,
        });
    });

    await t.test("provider deadline", async () => {
        const deadlineError = Object.assign(
            new Error('{"error":{"status":"DEADLINE_EXCEEDED"}}'),
            { status: 504 },
        );
        const { GoogleGenAIClass } = createMockSdk(deadlineError);
        const provider = new GeminiProvider({
            GoogleGenAIClass,
            config: {
                apiKey: "test-key",
                model: "gemini-3.8-flash",
                temperature: 0.7,
                topP: 0.95,
                topK: 40,
                maxOutputTokens: 1200,
                isConfigured: () => true,
            },
        });

        await assert.rejects(provider.generateReply(assistantInput()), {
            code: "AI_REQUEST_TIMEOUT",
            statusCode: 504,
        });
    });
});

test("falls back once after a primary HTTP 503 within the per-model timeout", async () => {
    const calls = [];
    const options = [];
    const queue = [
        Object.assign(new Error("temporarily unavailable"), { status: 503 }),
        { text: "A genuine provider response." },
    ];
    class SequencedGoogleGenAI {
        constructor(settings) {
            options.push(settings);
            this.models = { generateContent: async ({ model }) => {
                calls.push(model);
                const next = queue.shift();
                if (next instanceof Error) throw next;
                return next;
            } };
        }
    }
    const provider = new GeminiProvider({
        GoogleGenAIClass: SequencedGoogleGenAI,
        config: {
            apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
            temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
        },
    });

    const result = await provider.generateReply(assistantInput());

    assert.deepEqual(calls, ["gemini-3.1-flash-lite", "gemini-3.8-flash"]);
    assert.ok(options.every((setting) => setting.httpOptions.timeout <= 25_000));
    assert.ok(options.every((setting) => setting.httpOptions.retryOptions.attempts === 1));
    assert.equal(result.modelUsed, "gemini-3.8-flash");
    assert.equal(result.reply, "A genuine provider response.");
});

test("falls back after a primary timeout instead of waiting out the total request budget", async () => {
    const calls = [];
    const options = [];
    class TimeoutThenFallbackGoogleGenAI {
        constructor(settings) {
            options.push(settings);
            this.models = { generateContent: async ({ model }) => {
                calls.push(model);
                if (model === "gemini-3.1-flash-lite") {
                    throw Object.assign(new Error("request timed out"), { status: 504 });
                }
                return { text: "Response from the fallback model." };
            } };
        }
    }
    const provider = new GeminiProvider({
        GoogleGenAIClass: TimeoutThenFallbackGoogleGenAI,
        config: {
            apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
            temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
        },
    });

    const originalWarn = console.warn;
    const originalError = console.error;
    console.warn = () => {};
    console.error = () => {};
    let result;
    try {
        result = await provider.generateReply(assistantInput());
    } finally {
        console.warn = originalWarn;
        console.error = originalError;
    }

    assert.deepEqual(calls, ["gemini-3.1-flash-lite", "gemini-3.8-flash"]);
    assert.ok(options.every((setting) => setting.httpOptions.timeout <= 25_000));
    assert.equal(result.modelUsed, "gemini-3.8-flash");
    assert.equal(result.reply, "Response from the fallback model.");
});

test("returns timeout when both models time out and makes no more than two attempts", async () => {
    const calls = [];
    class AlwaysTimeoutGoogleGenAI {
        constructor() {
            this.models = { generateContent: async ({ model }) => {
                calls.push(model);
                throw Object.assign(new Error("request timed out"), { status: 504 });
            } };
        }
    }
    const provider = new GeminiProvider({
        GoogleGenAIClass: AlwaysTimeoutGoogleGenAI,
        config: {
            apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
            temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
        },
    });

    await assert.rejects(provider.generateReply(assistantInput()), {
        code: "AI_REQUEST_TIMEOUT",
        statusCode: 504,
    });
    assert.deepEqual(calls, ["gemini-3.1-flash-lite", "gemini-3.8-flash"]);
});

test("propagates the fallback model error when primary timeout is followed by fallback unavailability", async () => {
    const calls = [];
    class TimeoutThenUnavailableGoogleGenAI {
        constructor() {
            this.models = { generateContent: async ({ model }) => {
                calls.push(model);
                if (model === "gemini-3.1-flash-lite") {
                    throw Object.assign(new Error("request timed out"), { status: 504 });
                }
                throw Object.assign(new Error("service unavailable"), { status: 503 });
            } };
        }
    }
    const provider = new GeminiProvider({
        GoogleGenAIClass: TimeoutThenUnavailableGoogleGenAI,
        config: {
            apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
            temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
        },
    });

    await assert.rejects(provider.generateReply(assistantInput()), {
        code: "AI_PROVIDER_UNAVAILABLE",
        statusCode: 503,
    });
    assert.deepEqual(calls, ["gemini-3.1-flash-lite", "gemini-3.8-flash"]);
});

test("does not start a model attempt after the total deadline has expired", async () => {
    let calls = 0;
    class UnusedGoogleGenAI {
        constructor() {
            this.models = { generateContent: async () => {
                calls += 1;
                return { text: "Should not run." };
            } };
        }
    }
    const provider = new GeminiProvider({
        GoogleGenAIClass: UnusedGoogleGenAI,
        config: {
            apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
            temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
        },
    });

    await assert.rejects(provider.generateReply({
        ...assistantInput(),
        deadlineAt: Date.now() - 1,
    }), { code: "AI_REQUEST_TIMEOUT", statusCode: 504 });
    assert.equal(calls, 0);
});

test("returns a sanitized unavailable error when both models return HTTP 503", async () => {
    const calls = [];
    class UnavailableGoogleGenAI {
        constructor() {
            this.models = { generateContent: async ({ model }) => {
                calls.push(model);
                throw Object.assign(new Error("upstream unavailable"), { status: 503 });
            } };
        }
    }
    const provider = new GeminiProvider({
        GoogleGenAIClass: UnavailableGoogleGenAI,
        config: {
            apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
            temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
        },
    });

    const originalError = console.error;
    console.error = () => {};
    try {
        await assert.rejects(provider.generateReply(assistantInput()), {
            code: "AI_PROVIDER_UNAVAILABLE",
            statusCode: 503,
            message: "The AI service is temporarily unavailable. Please try again shortly.",
        });
    } finally {
        console.error = originalError;
    }
    assert.deepEqual(calls, ["gemini-3.1-flash-lite", "gemini-3.8-flash"]);
});

test("does not fall back for project-wide quota exhaustion", async () => {
    let calls = 0;
    class QuotaGoogleGenAI {
        constructor() {
            this.models = { generateContent: async () => {
                calls += 1;
                throw Object.assign(new Error("quota exceeded"), { status: 429, code: "RESOURCE_EXHAUSTED" });
            } };
        }
    }
    const provider = new GeminiProvider({
        GoogleGenAIClass: QuotaGoogleGenAI,
        config: {
            apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
            temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
        },
    });

    await assert.rejects(provider.generateReply(assistantInput()), { code: "AI_QUOTA_EXCEEDED" });
    assert.equal(calls, 1);
});

test("uses fallback once for an explicitly model-specific primary quota", async () => {
    const calls = [];
    class ModelQuotaGoogleGenAI {
        constructor() {
            this.models = { generateContent: async ({ model }) => {
                calls.push(model);
                if (model === "gemini-3.1-flash-lite") {
                    throw Object.assign(new Error(JSON.stringify({ error: {
                        code: 429,
                        details: [{
                            "@type": "type.googleapis.com/google.rpc.QuotaFailure",
                            violations: [{ quotaDimensions: { model: "gemini-3.1-flash-lite" } }],
                        }],
                    } })), { status: 429 });
                }
                return { text: "Response from verified fallback." };
            } };
        }
    }
    const provider = new GeminiProvider({
        GoogleGenAIClass: ModelQuotaGoogleGenAI,
        config: {
            apiKey: "test-key", model: "gemini-3.1-flash-lite", fallbackModel: "gemini-3.8-flash",
            temperature: 0.7, topP: 0.95, topK: 40, maxOutputTokens: 1200, isConfigured: () => true,
        },
    });

    const result = await provider.generateReply(assistantInput());
    assert.deepEqual(calls, ["gemini-3.1-flash-lite", "gemini-3.8-flash"]);
    assert.equal(result.modelUsed, "gemini-3.8-flash");
});
