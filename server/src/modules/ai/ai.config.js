export const aiConfig = {
    get apiKey() {
        return process.env.GEMINI_API_KEY || "";
    },
    get model() {
        return process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
    },
    get fallbackModel() {
        return process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.1-flash-lite";
    },
    temperature: 0.7,
    topP: 0.95,
    topK: 40,
    maxOutputTokens: 1200,
    isConfigured() {
        const key = this.apiKey;
        return typeof key === "string" && key.trim().length > 0;
    },
};
