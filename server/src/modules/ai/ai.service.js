import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { BookingStatus, Role } from "@prisma/client";
import { aiRepository } from "./ai.repository.js";
import { geminiProvider } from "./providers/gemini.provider.js";
export class AiService {
    /**
     * Enforces that the assistant is only accessible to students.
     * Throws an error or returns unauthorized if user is an instructor or admin.
     */
    async verifyStudentAccess(userId) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                experienceLevel: true,
            },
        });
        if (!user) {
            throw new Error("User not found");
        }
        // Constraint: AI Assistant is ONLY for the student side, not instructor or admin
        if (user.role !== Role.STUDENT) {
            const err = new Error("The ZenFlow AI Wellness Assistant is currently available exclusively for student practitioners.");
            err.statusCode = 403;
            throw err;
        }
        return user;
    }
    /**
     * Gathers rich context about the student, including upcoming bookings and available live classes.
     */
    async getStudentContext(userId) {
        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: {
                subscriptions: {
                    where: { status: "ACTIVE" },
                    include: { plan: true },
                    take: 1,
                },
                bookings: {
                    where: {
                        session: {
                            startsAt: { gte: new Date() },
                        },
                        status: BookingStatus.BOOKED,
                    },
                    include: {
                        session: {
                            include: {
                                class: {
                                    include: {
                                        instructor: {
                                            include: {
                                                user: { select: { name: true } },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    take: 3,
                },
            },
        });
        if (!user) {
            throw new Error("Student not found");
        }
        const activeSub = user.subscriptions[0];
        const activePlanName = activeSub?.plan?.name || "Pay As You Go";
        const creditsRemaining = activeSub?.creditsRemaining ?? null;
        const upcomingBookings = user.bookings.map((b) => ({
            title: b.session.class.title,
            startsAt: b.session.startsAt.toLocaleDateString("en-IN", {
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
            }),
            instructorName: b.session.class.instructor?.user?.name || "Instructor",
        }));
        // Fetch active classes from ZenFlow to give Google Gemini ground truth
        const yogaClasses = await prisma.yogaClass.findMany({
            where: { isActive: true },
            take: 6,
            include: {
                instructor: {
                    include: {
                        user: { select: { name: true } },
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });
        const availableClasses = yogaClasses.map((c) => ({
            id: c.id,
            title: c.title,
            instructorName: c.instructor?.user?.name || "Certified Teacher",
            style: String(c.style),
            level: String(c.level),
            durationMin: c.durationMin,
        }));
        return {
            studentName: user.name || "Practitioner",
            studentEmail: user.email,
            experienceLevel: user.experienceLevel ? String(user.experienceLevel) : "All Levels",
            activePlanName,
            creditsRemaining,
            upcomingBookings,
            availableClasses,
        };
    }
    /**
     * Processes a student's chat message using Google Gemini with student context.
     */
    async sendMessage(userId, userMessage, requestId = randomUUID()) {
        await this.verifyStudentAccess(userId);
        const studentContext = await this.getStudentContext(userId);
        const conversation = await aiRepository.getOrCreateConversation(userId);
        const userMessageId = `${requestId}:user`;
        const assistantMessageId = `${requestId}:assistant`;
        const previousReply = await aiRepository.getMessage(conversation.id, assistantMessageId);
        if (previousReply) {
            return {
                reply: previousReply.content,
                suggestedClasses: geminiProvider.extractSuggestedClasses(
                    previousReply.content,
                    studentContext.availableClasses || [],
                ),
                // The current message schema does not persist the model name.
                // Avoid claiming that a replay used the primary model when it may
                // have been generated by the fallback.
                modelUsed: null,
                source: "gemini",
            };
        }
        // Fetch recent message history
        const existingMessages = await aiRepository.getConversationMessages(conversation.id, 8);
        const conversationHistory = existingMessages.map((m) => ({
            role: m.role === "USER" ? "user" : "assistant",
            content: m.content,
        }));
        if (!(await aiRepository.getMessage(conversation.id, userMessageId))) {
            try {
                await aiRepository.saveMessage(conversation.id, "USER", userMessage, userMessageId);
            } catch (error) {
                if (error?.code !== "P2002" || !(await aiRepository.getMessage(conversation.id, userMessageId))) {
                    throw error;
                }
            }
        }
        // Call Google Gemini Provider
        const replyOutput = await geminiProvider.generateReply({
            userMessage,
            studentContext,
            conversationHistory,
        });
        try {
            await aiRepository.saveMessage(
                conversation.id,
                "ASSISTANT",
                replyOutput.reply,
                assistantMessageId,
            );
            return replyOutput;
        } catch (error) {
            if (error?.code !== "P2002") {
                throw error;
            }
            const persistedReply = await aiRepository.getMessage(conversation.id, assistantMessageId);
            if (!persistedReply) {
                throw error;
            }
            return { ...replyOutput, reply: persistedReply.content };
        }
    }
    /**
     * Retrieves conversation history for the student.
     */
    async getChatHistory(userId) {
        await this.verifyStudentAccess(userId);
        const conversation = await aiRepository.getOrCreateConversation(userId);
        const messages = await aiRepository.getConversationMessages(conversation.id, 30);
        return messages.map((m) => ({
            id: m.id,
            role: m.role === "USER" ? "user" : "assistant",
            content: m.content,
            createdAt: m.createdAt,
        }));
    }
    /**
     * Clears the student's conversation history.
     */
    async clearChat(userId) {
        await this.verifyStudentAccess(userId);
        await aiRepository.clearConversation(userId);
    }
}
export const aiService = new AiService();
