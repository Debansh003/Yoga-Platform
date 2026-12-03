import assert from "node:assert/strict";
import test from "node:test";
import { aiRepository } from "./ai.repository.js";
import { aiService } from "./ai.service.js";
import { geminiProvider } from "./providers/gemini.provider.js";

const requestId = "8f0a8f4c-9b26-4d81-8f8c-faa934b73f4e";

function mockChatDependencies(t, generateReply, saveMessageOverride) {
    const messages = new Map();
    let generatedId = 0;

    t.mock.method(aiService, "verifyStudentAccess", async () => {});
    t.mock.method(aiService, "getStudentContext", async () => ({
        studentName: "Practitioner",
        experienceLevel: "BEGINNER",
        availableClasses: [],
    }));
    t.mock.method(aiRepository, "getOrCreateConversation", async () => ({
        id: "test-conversation",
    }));
    t.mock.method(aiRepository, "getConversationMessages", async () =>
        [...messages.values()].sort((left, right) => left.createdAt - right.createdAt),
    );
    t.mock.method(aiRepository, "getMessage", async (_conversationId, id) =>
        messages.get(id) || null,
    );
    const saveMessage = async (conversationId, role, content, id) => {
        const messageId = id || `generated-${++generatedId}`;
        if (messages.has(messageId)) {
            throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
        }
        const message = {
            id: messageId,
            conversationId,
            role,
            content,
            createdAt: new Date(),
        };
        messages.set(messageId, message);
        return message;
    };
    t.mock.method(aiRepository, "saveMessage", saveMessageOverride
        ? (...args) => saveMessageOverride(saveMessage, ...args)
        : saveMessage);
    t.mock.method(geminiProvider, "generateReply", generateReply);

    return messages;
}

test("persists and replays the genuine fallback response for duplicate request retries", async (t) => {
    let providerCalls = 0;
    const messages = mockChatDependencies(t, async () => {
        providerCalls += 1;
        return {
            reply: "A gentle beginner pose is Balasana.",
            suggestedClasses: [],
            modelUsed: "gemini-3.1-flash-lite",
            source: "gemini",
        };
    });

    const first = await aiService.sendMessage("student-1", "Suggest a pose", requestId);
    const retry = await aiService.sendMessage("student-1", "Suggest a pose", requestId);

    assert.equal(first.source, "gemini");
    assert.equal(first.modelUsed, "gemini-3.1-flash-lite");
    assert.equal(retry.reply, first.reply);
    assert.equal(retry.modelUsed, null);
    assert.equal(providerCalls, 1);
    assert.equal([...messages.values()].filter((message) => message.role === "USER").length, 1);
    assert.equal([...messages.values()].filter((message) => message.role === "ASSISTANT").length, 1);
});

test("retains the submitted message but stores no assistant reply after provider failure", async (t) => {
    let providerCalls = 0;
    const messages = mockChatDependencies(t, async () => {
        providerCalls += 1;
        if (providerCalls === 1) {
            throw Object.assign(new Error("Timed out"), {
                code: "AI_REQUEST_TIMEOUT",
                statusCode: 504,
            });
        }
        return {
            reply: "Try a supported seated pose.",
            suggestedClasses: [],
            modelUsed: "gemini-3.8-flash",
            source: "gemini",
        };
    });

    await assert.rejects(
        aiService.sendMessage("student-1", "Suggest a pose", requestId),
        { code: "AI_REQUEST_TIMEOUT" },
    );
    assert.equal([...messages.values()].filter((message) => message.role === "USER").length, 1);
    assert.equal([...messages.values()].filter((message) => message.role === "ASSISTANT").length, 0);

    const retry = await aiService.sendMessage("student-1", "Suggest a pose", requestId);
    assert.equal(retry.source, "gemini");
    assert.equal([...messages.values()].filter((message) => message.role === "USER").length, 1);
    assert.equal([...messages.values()].filter((message) => message.role === "ASSISTANT").length, 1);
});

test("returns a classified persistence error and does not call Gemini when user-message save fails", async (t) => {
    let providerCalls = 0;
    mockChatDependencies(
        t,
        async () => {
            providerCalls += 1;
            return { reply: "Should not run", source: "gemini" };
        },
        async () => {
            throw Object.assign(new Error("database host details"), { code: "P1001" });
        },
    );

    await assert.rejects(
        aiService.sendMessage("student-1", "Suggest a pose", requestId),
        {
            code: "AI_PERSISTENCE_FAILED",
            statusCode: 503,
            message: "The conversation could not be loaded or saved. Please try again.",
        },
    );
    assert.equal(providerCalls, 0);
});

test("does not return an unpersisted Gemini reply when assistant-message save fails", async (t) => {
    let providerCalls = 0;
    const messages = mockChatDependencies(
        t,
        async () => {
            providerCalls += 1;
            return {
                reply: "A genuine provider result that cannot be saved.",
                suggestedClasses: [],
                modelUsed: "gemini-3.1-flash-lite",
                source: "gemini",
            };
        },
        async (saveDefaultMessage, conversationId, role, content, id) => {
            if (role === "ASSISTANT") {
                throw Object.assign(new Error("database host details"), { code: "P1001" });
            }
            return saveDefaultMessage(conversationId, role, content, id);
        },
    );

    await assert.rejects(
        aiService.sendMessage("student-1", "Suggest a pose", requestId),
        { code: "AI_PERSISTENCE_FAILED", statusCode: 503 },
    );
    assert.equal(providerCalls, 1);
    assert.equal([...messages.values()].filter((message) => message.role === "USER").length, 1);
    assert.equal([...messages.values()].filter((message) => message.role === "ASSISTANT").length, 0);
});
