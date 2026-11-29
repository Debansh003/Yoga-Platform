
import { GoogleGenAI } from "@google/genai";
import { aiConfig } from "../ai.config.js";
import { buildWellnessSystemPrompt } from "../prompts/wellness-system.prompt.js";

const REQUEST_TIMEOUT_MS = 30_000;

function providerError(code, statusCode, message, cause) {
    const error = new Error(message, { cause });
    error.code = code;
    error.statusCode = statusCode;
    return error;
}

function mapProviderError(error) {
    const status = Number(error?.status || error?.statusCode);
    const detail = typeof error?.message === "string" ? error.message : "";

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

    if (status === 429) {
        return providerError(
            "AI_RATE_LIMITED",
            503,
            "The AI service is temporarily busy. Please try again shortly.",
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
        this.client = null;
    }

    getClient() {
        if (!this.config.isConfigured()) {
            throw providerError(
                "AI_NOT_CONFIGURED",
                503,
                "The AI assistant is not configured. Please contact support.",
            );
        }

        if (!this.client) {
            this.client = new this.GoogleGenAIClass({
                apiKey: this.config.apiKey,
                httpOptions: {
                    timeout: REQUEST_TIMEOUT_MS,
                },
            });
        }

        return this.client;
    }

    async generateReply(input) {
        const {
            userMessage,
            studentContext,
            conversationHistory,
        } = input;

        const client = this.getClient();
        const systemInstruction =
            buildWellnessSystemPrompt(studentContext);

        try {
            const response = await client.models.generateContent({
                model: this.config.model,

                contents: [
                    ...completeHistoryTurns(conversationHistory),
                    {
                        role: "user",
                        parts: [{ text: userMessage }],
                    },
                ],

                config: {
                    systemInstruction,
                    temperature: this.config.temperature,
                    topP: this.config.topP,
                    topK: this.config.topK,
                    maxOutputTokens: this.config.maxOutputTokens,
                },
            });

            const finishReason =
                response?.candidates?.[0]?.finishReason;

            if (
                response?.promptFeedback?.blockReason ||
                [
                    "BLOCKLIST",
                    "IMAGE_SAFETY",
                    "PROHIBITED_CONTENT",
                    "RECITATION",
                    "SAFETY",
                    "SPII",
                ].includes(finishReason)
            ) {
                throw providerError(
                    "AI_RESPONSE_BLOCKED",
                    422,
                    "The AI service could not provide a response to that message. Please rephrase it.",
                );
            }

            const reply = response?.text;

            if (
                typeof reply !== "string" ||
                !reply.trim()
            ) {
                throw providerError(
                    "AI_EMPTY_RESPONSE",
                    502,
                    "The AI service returned an empty response. Please try again.",
                );
            }

            return {
                reply: reply.trim(),

                suggestedClasses: this.extractSuggestedClasses(
                    reply,
                    studentContext.availableClasses || [],
                ),

                modelUsed: this.config.model,
                source: "gemini",
            };

        } catch (error) {
            if (
                typeof error?.code === "string" &&
                error.code.startsWith("AI_")
            ) {
                throw error;
            }

            const mappedError = mapProviderError(error);

            // Diagnostic logging: never log API keys or request headers.
            console.error("[GeminiProvider] Request failed:", {
                code: mappedError.code,
                statusCode: mappedError.statusCode,
                providerStatus:
                    error?.status || error?.statusCode || null,
                providerMessage:
                    error?.message || "No provider message",
                providerName:
                    error?.name || "UnknownError",
                model: this.config.model,
            });

            throw mappedError;
        }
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
