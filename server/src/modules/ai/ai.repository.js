import { prisma } from "../../lib/prisma.js";
import { MessageRole } from "@prisma/client";
export class AiRepository {
    /**
     * Finds or creates the active assistant conversation for a student.
     */
    async getOrCreateConversation(userId) {
        let conversation = await prisma.assistantConversation.findFirst({
            where: { userId },
            orderBy: { updatedAt: "desc" },
        });
        if (!conversation) {
            conversation = await prisma.assistantConversation.create({
                data: {
                    userId,
                    title: "Wellness & Practice Guidance",
                },
            });
        }
        return conversation;
    }
    /**
     * Retrieves messages for a conversation, ordered chronologically.
     */
    async getConversationMessages(conversationId, limit = 20) {
        const messages = await prisma.assistantMessage.findMany({
            where: { conversationId },
            orderBy: { createdAt: "desc" },
            take: limit,
        });
        return messages.reverse();
    }
    /**
     * Saves a new message to the conversation.
     */
    async getMessage(conversationId, id) {
        return prisma.assistantMessage.findFirst({
            where: { conversationId, id },
        });
    }
    async saveMessage(conversationId, role, content, id) {
        const message = await prisma.assistantMessage.create({
            data: {
                ...(id ? { id } : {}),
                conversationId,
                role: role === "USER" ? MessageRole.USER : MessageRole.ASSISTANT,
                content,
            },
        });
        await prisma.assistantConversation.update({
            where: { id: conversationId },
            data: { updatedAt: new Date() },
        });
        return message;
    }
    /**
     * Deletes all messages in the student's conversation.
     */
    async clearConversation(userId) {
        const conversation = await prisma.assistantConversation.findFirst({
            where: { userId },
            orderBy: { updatedAt: "desc" },
        });
        if (conversation) {
            await prisma.assistantMessage.deleteMany({
                where: { conversationId: conversation.id },
            });
        }
    }
}
export const aiRepository = new AiRepository();
