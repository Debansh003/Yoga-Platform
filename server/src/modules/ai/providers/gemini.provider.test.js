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
    process.env.GEMINI_MODEL = "gemini-3.8-flash";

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
        assert.equal(captured.options.httpOptions.timeout, 30_000);
        assert.equal(captured.request.model, "gemini-3.8-flash");
        assert.equal(captured.request.contents.at(-1).parts[0].text, assistantInput().userMessage);
        assert.equal(captured.request.contents[0].parts[0].text, "I am new to yoga.");
        assert.equal(captured.request.contents[1].role, "model");
        assert.match(captured.request.config.systemInstruction, /Asha Rao/);
        assert.match(captured.request.config.systemInstruction, /Gentle Hatha/);
        assert.equal(result.reply, "Try Gentle Hatha with Mira.");
        assert.equal(result.modelUsed, "gemini-3.8-flash");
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
        const quotaError = Object.assign(new Error("quota"), { status: 429 });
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
            code: "AI_RATE_LIMITED",
            statusCode: 503,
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
