
import { GoogleGenAI } from "@google/genai";
import { aiConfig } from "../ai.config.js";
import { buildWellnessSystemPrompt } from "../prompts/wellness-system.prompt.js";
import { logger } from "../../../lib/logger.js";

const REQUEST_TIMEOUT_MS = 52_000;
const MODEL_ATTEMPT_TIMEOUT_MS = 25_000;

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
        /api.?key|invalid credential/i.test(detail)
    ) {
        return providerError(
            "AI_PROVIDER_AUTH_FAILED",
            502,
            "The AI service could not authenticate this request. Please try again later.",
            error,
        );
    }

    if (status === 403) {
        return providerError(
            "AI_PROVIDER_FORBIDDEN",
            502,
            "The AI service project does not have access to this model. Please contact support.",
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
    // Retry only through the other configured model, once, for transient errors.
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
    } = {}) {
        this.GoogleGenAIClass = GoogleGenAIClass;
        this.config = config;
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
            requestId,
            deadlineAt,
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
        let lastError;
        let attempt = 0;
        const startedAt = Date.now();
        const hasEndpointDeadline = Number.isFinite(deadlineAt);
        const requestDeadlineAt = Math.min(
            startedAt + REQUEST_TIMEOUT_MS,
            hasEndpointDeadline ? deadlineAt : startedAt + REQUEST_TIMEOUT_MS,
        );
        const responseReserveMs = hasEndpointDeadline ? 1_500 : 0;
        let finalCode = "AI_PROVIDER_ERROR";

        try {
            for (const model of modelCandidates) {
                // Reserve time for persistence and the HTTP response after generation.
                const remainingMs = requestDeadlineAt - Date.now() - responseReserveMs;
                if (remainingMs <= 0) break;
                const attemptTimeoutMs = Math.min(MODEL_ATTEMPT_TIMEOUT_MS, remainingMs);
                const attemptStartedAt = Date.now();
                attempt += 1;

                try {
                    const response = await this.getClient(attemptTimeoutMs).models.generateContent({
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

                    finalCode = "SUCCESS";
                    logger.info({
                        event: "gemini_model_attempt",
                        requestId,
                        model,
                        attempt,
                        attemptStartTime: new Date(attemptStartedAt).toISOString(),
                        durationMs: Date.now() - attemptStartedAt,
                        providerStatus: null,
                        errorClassification: null,
                        fallbackAttempted: attempt > 1,
                        outcome: "success",
                    }, "Gemini model attempt completed");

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
                    const mappedError = typeof error?.code === "string" && error.code.startsWith("AI_")
                        ? error
                        : mapProviderError(error);
                    this.logProviderFailure(
                        error,
                        mappedError,
                        model,
                        attempt,
                        Date.now() - attemptStartedAt,
                        requestId,
                        attemptStartedAt,
                    );
                    lastError = mappedError;
                    finalCode = mappedError.code;

                    const modelQuotaAllowsFallback =
                        mappedError.code === "AI_QUOTA_EXCEEDED" &&
                        model === this.config.model &&
                        isModelSpecificQuota(error, model);
                    const canFallBack =
                        isSafeToRetry(mappedError) ||
                        mappedError.code === "AI_REQUEST_TIMEOUT" ||
                        mappedError.code === "AI_NETWORK_ERROR" ||
                        mappedError.code === "AI_MODEL_UNAVAILABLE" ||
                        modelQuotaAllowsFallback;

                    if (!canFallBack || model === modelCandidates.at(-1)) {
                        throw mappedError;
                    }
                }
            }

            throw lastError || providerError(
                "AI_REQUEST_TIMEOUT", 504,
                "The AI service took too long to respond. Please try again.",
            );
        } catch (error) {
            finalCode = error?.code || finalCode;
            if (error && typeof error === "object") {
                error.fallbackAttempted = attempt > 1;
            }
            throw error;
        } finally {
            logger.info({
                event: "gemini_generation_complete",
                requestId,
                durationMs: Date.now() - startedAt,
                attempts: attempt,
                fallbackAttempted: attempt > 1,
                outcome: finalCode === "SUCCESS" ? "success" : "failure",
                code: finalCode,
            }, "Gemini generation completed");
        }
    }

    logProviderFailure(error, mappedError, model, attempt, durationMs, requestId, attemptStartedAt) {
        // Omit provider messages/bodies: they can contain submitted content.
        logger.warn({
            event: "gemini_model_attempt",
            requestId,
            code: mappedError.code,
            statusCode: mappedError.statusCode,
            providerStatus: error?.status || error?.statusCode || null,
            providerCode: error?.code || null,
            providerName: error?.name || "UnknownError",
            model,
            attempt,
            attemptStartTime: new Date(attemptStartedAt).toISOString(),
            durationMs,
            errorClassification: mappedError.code,
            fallbackAttempted: attempt > 1,
            outcome: "failure",
        }, "Gemini model attempt failed");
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
