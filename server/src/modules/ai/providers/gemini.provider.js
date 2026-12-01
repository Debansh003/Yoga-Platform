
import { GoogleGenAI } from "@google/genai";
import { aiConfig } from "../ai.config.js";
import { buildWellnessSystemPrompt } from "../prompts/wellness-system.prompt.js";

const REQUEST_TIMEOUT_MS = 25_000;
const MAX_PROVIDER_ATTEMPTS = 3;
const MIN_SDK_TIMEOUT_MS = 10_000;
const RETRY_BASE_DELAY_MS = 200;
const RETRY_JITTER_MS = 200;

function providerError(code, statusCode, message, cause) {
    const error = new Error(message, { cause });
    error.code = code;
    error.statusCode = statusCode;
    return error;
}

function mapProviderError(error) {
    const status = Number(error?.status || error?.statusCode);
    const detail = typeof error?.message === "string" ? error.message : "";
    const providerCode = String(error?.code || "");

    if (
        status === 401 ||
        status === 403 ||
        /api.?key|invalid credential/i.test(detail)
    ) {
        return providerError(
            "AI_PROVIDER_AUTH_FAILED",
            502,
            "The AI service could not authenticate this request. Please try again later.",
            error,
        );
    }

    if (
        status === 404 ||
        /model.{0,40}(not found|unsupported|invalid)|unknown model/i.test(detail)
    ) {
        return providerError(
            "AI_MODEL_UNAVAILABLE",
            502,
            "The configured AI model is unavailable. Please contact support.",
            error,
        );
    }

    if (status === 429 && /quota|resource.?exhausted|billing/i.test(`${providerCode} ${detail}`)) {
        return providerError(
            "AI_QUOTA_EXCEEDED",
            503,
            "The AI service has reached its current usage limit. Please try again later.",
            error,
        );
    }

    if (status === 429) {
        return providerError(
            "AI_RATE_LIMITED",
            503,
            "The AI service is temporarily busy. Please try again shortly.",
            error,
        );
    }

    if (status === 503 || /\bUNAVAILABLE\b|high demand/i.test(`${providerCode} ${detail}`)) {
        return providerError(
            "AI_PROVIDER_UNAVAILABLE",
            503,
            "The AI service is temporarily unavailable. Please try again shortly.",
            error,
        );
    }

    if (status === 400 || /invalid argument|malformed|request format/i.test(detail)) {
        return providerError(
            "AI_REQUEST_INVALID",
            502,
            "The AI service rejected the request format. Please contact support.",
            error,
        );
    }

    if (
        status === 408 ||
        status === 504 ||
        error?.name === "AbortError" ||
        error?.name === "TimeoutError" ||
        /timed? ?out|timeout|deadline.?expired|deadline_exceeded/i.test(detail)
    ) {
        return providerError(
            "AI_REQUEST_TIMEOUT",
            504,
            "The AI service took too long to respond. Please try again.",
            error,
        );
    }

    if (/fetch|network|econn|enotfound/i.test(detail)) {
        return providerError(
            "AI_NETWORK_ERROR",
            503,
            "The AI service is temporarily unreachable. Please try again shortly.",
            error,
        );
    }

    return providerError(
        "AI_PROVIDER_ERROR",
        502,
        "The AI service could not complete this request. Please try again later.",
        error,
    );
}

function isSafeToRetry(error) {
    // These responses confirm the provider did not accept the generation.
    // Do not retry timeouts or network failures because the remote generation
    // may have completed even though its response was lost.
    return error?.code === "AI_PROVIDER_UNAVAILABLE" || error?.code === "AI_RATE_LIMITED";
}

function isModelSpecificQuota(cause, model) {
    try {
        const body = JSON.parse(cause?.message || "{}");
        const violations = body?.error?.details?.filter((detail) =>
            detail?.["@type"]?.endsWith("QuotaFailure"),
        ).flatMap((detail) => detail.violations || []) || [];
        return violations.some((violation) => violation?.quotaDimensions?.model === model);
    } catch {
        return false;
    }
}

function retryDelay(attempt, random = Math.random) {
    const exponential = RETRY_BASE_DELAY_MS * (2 ** attempt);
    return exponential + Math.floor(random() * RETRY_JITTER_MS);
}

function completeHistoryTurns(history) {
    const turns = [];
    let pendingUserMessage = null;

    for (const message of (Array.isArray(history) ? history : []).slice(-10)) {
        if (
            typeof message?.content !== "string" ||
            !message.content.trim()
        ) {
            continue;
        }

        if (message.role === "user" && pendingUserMessage === null) {
            pendingUserMessage = message.content;
        } else if (
            message.role === "assistant" &&
            pendingUserMessage !== null
        ) {
            turns.push(
                { role: "user", parts: [{ text: pendingUserMessage }] },
                { role: "model", parts: [{ text: message.content }] },
            );

            pendingUserMessage = null;
        }
    }

    return turns;
}

export class GeminiProvider {
    constructor({
        GoogleGenAIClass = GoogleGenAI,
        config = aiConfig,
        sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
        random = Math.random,
    } = {}) {
        this.GoogleGenAIClass = GoogleGenAIClass;
        this.config = config;
        this.sleep = sleep;
        this.random = random;
    }

    getClient(timeoutMs = REQUEST_TIMEOUT_MS) {
        if (!this.config.isConfigured()) {
            throw providerError(
                "AI_NOT_CONFIGURED",
                503,
                "The AI assistant is not configured. Please contact support.",
            );
        }

        return new this.GoogleGenAIClass({
            apiKey: this.config.apiKey,
            httpOptions: {
                timeout: timeoutMs,
                retryOptions: { attempts: 1 },
            },
        });
    }

    async generateReply(input) {
        const {
            userMessage,
            studentContext,
            conversationHistory,
        } = input;

        const systemInstruction =
            buildWellnessSystemPrompt(studentContext);
        const contents = [
            ...completeHistoryTurns(conversationHistory),
            { role: "user", parts: [{ text: userMessage }] },
        ];
        const modelCandidates = [...new Set([
            this.config.model,
            this.config.fallbackModel,
        ].filter(Boolean))];
        if (modelCandidates.length > 1) modelCandidates.push(modelCandidates[1]);
        let lastError;
        let attempt = 0;
        const startedAt = Date.now();

        for (const model of modelCandidates) {
            if (attempt > 0) await this.sleep(retryDelay(attempt - 1, this.random));
            const remainingMs = REQUEST_TIMEOUT_MS - (Date.now() - startedAt);
            if (remainingMs < MIN_SDK_TIMEOUT_MS) break;
            attempt += 1;

            try {
                    const response = await this.getClient(remainingMs).models.generateContent({
                        model,
                        contents,
                        config: {
                            systemInstruction,
                            temperature: this.config.temperature,
                            topP: this.config.topP,
                            topK: this.config.topK,
                            maxOutputTokens: this.config.maxOutputTokens,
                        },
                    });

                    const finishReason = response?.candidates?.[0]?.finishReason;
                    if (
                        response?.promptFeedback?.blockReason ||
                        ["BLOCKLIST", "IMAGE_SAFETY", "PROHIBITED_CONTENT", "RECITATION", "SAFETY", "SPII"].includes(finishReason)
                    ) {
                        throw providerError(
                            "AI_RESPONSE_BLOCKED", 422,
                            "The AI service could not provide a response to that message. Please rephrase it.",
                        );
                    }

                    const reply = response?.text;
                    if (typeof reply !== "string" || !reply.trim()) {
                        throw providerError(
                            "AI_EMPTY_RESPONSE", 502,
                            "The AI service returned an empty response. Please try again.",
                        );
                    }

                    return {
                        reply: reply.trim(),
                        suggestedClasses: this.extractSuggestedClasses(
                            reply,
                            studentContext.availableClasses || [],
                        ),
                        modelUsed: model,
                        source: "gemini",
                    };
            } catch (error) {
                    if (typeof error?.code === "string" && error.code.startsWith("AI_")) {
                        throw error;
                    }

                    const mappedError = mapProviderError(error);
                    this.logProviderFailure(error, mappedError, model);
                    lastError = mappedError;

                const modelQuotaAllowsFallback =
                    mappedError.code === "AI_QUOTA_EXCEEDED" &&
                    model === this.config.model &&
                    isModelSpecificQuota(error, model);
                if (
                    (!isSafeToRetry(mappedError) && !modelQuotaAllowsFallback) ||
                    (model === this.config.fallbackModel && !isSafeToRetry(mappedError)) ||
                    attempt >= MAX_PROVIDER_ATTEMPTS
                ) {
                    throw mappedError;
                }
            }
        }

        throw lastError || providerError(
            "AI_PROVIDER_ERROR", 502,
            "The AI service could not complete this request. Please try again later.",
        );
    }

    logProviderFailure(error, mappedError, model) {
        // Omit provider messages/bodies: they can contain submitted content.
        console.error("[GeminiProvider] Request failed:", {
            code: mappedError.code,
            statusCode: mappedError.statusCode,
            providerStatus: error?.status || error?.statusCode || null,
            providerCode: error?.code || null,
            providerName: error?.name || "UnknownError",
            model,
            providerStack: typeof error?.stack === "string"
                ? error.stack.split("\n").slice(1)
                : [],
        });
    }

    extractSuggestedClasses(text, availableClasses) {
        if (!availableClasses.length) {
            return [];
        }

        const lower = text.toLowerCase();

        return availableClasses
            .filter((yogaClass) =>
                lower.includes(yogaClass.title.toLowerCase())
            )
            .slice(0, 3);
    }
}

export const geminiProvider = new GeminiProvider();
