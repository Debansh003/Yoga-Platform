import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { BookingStatus, Role } from "@prisma/client";
import { aiRepository } from "./ai.repository.js";
import { geminiProvider } from "./providers/gemini.provider.js";
import { logger } from "../../lib/logger.js";

function createPersistenceError(error, stage) {
    const wrapped = new Error(
        "The conversation could not be loaded or saved. Please try again.",
        { cause: error },
    );
    wrapped.code = "AI_PERSISTENCE_FAILED";
    wrapped.statusCode = 503;
    wrapped.persistenceStage = stage;
    return wrapped;
}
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
    async sendMessage(userId, userMessage, requestId = randomUUID(), deadlineAt) {
        const startedAt = Date.now();
        let generationDurationMs = 0;
        let persistenceDurationMs = 0;
        let modelUsed = null;
        let fallbackAttempted = false;
        let finalCode = "AI_SERVICE_ERROR";
        let finalOutcome = "failure";
        let persistenceStage = null;

        const withPersistenceTiming = async (stage, operation) => {
            const persistenceStartedAt = Date.now();
            persistenceStage = stage;
            try {
                return await operation();
            } catch (error) {
                if (error?.code === "P2002") throw error;
                throw createPersistenceError(error, stage);
            } finally {
                persistenceDurationMs += Date.now() - persistenceStartedAt;
            }
        };

        try {
            await this.verifyStudentAccess(userId);
            const studentContext = await this.getStudentContext(userId);
            const conversation = await withPersistenceTiming(
                "conversation_lookup",
                () => aiRepository.getOrCreateConversation(userId),
            );
            const userMessageId = `${requestId}:user`;
            const assistantMessageId = `${requestId}:assistant`;
            const previousReply = await withPersistenceTiming(
                "assistant_reply_lookup",
                () => aiRepository.getMessage(conversation.id, assistantMessageId),
            );
            if (previousReply) {
                finalCode = "SUCCESS_REPLAYED";
                finalOutcome = "success";
                return {
                    reply: previousReply.content,
                    suggestedClasses: geminiProvider.extractSuggestedClasses(
                        previousReply.content,
                        studentContext.availableClasses || [],
                    ),
                    // The current schema does not persist model metadata.
                    modelUsed: null,
                    source: "gemini",
                };
            }

            const existingMessages = await withPersistenceTiming(
                "conversation_history_lookup",
                () => aiRepository.getConversationMessages(conversation.id, 8),
            );
            const conversationHistory = existingMessages.map((message) => ({
                role: message.role === "USER" ? "user" : "assistant",
                content: message.content,
            }));

            const existingUserMessage = await withPersistenceTiming(
                "user_message_lookup",
                () => aiRepository.getMessage(conversation.id, userMessageId),
            );
            if (!existingUserMessage) {
                try {
                    await withPersistenceTiming(
                        "user_message_save",
                        () => aiRepository.saveMessage(conversation.id, "USER", userMessage, userMessageId),
                    );
                } catch (error) {
                    if (error?.code !== "P2002") throw error;
                    const persistedUserMessage = await withPersistenceTiming(
                        "user_message_race_check",
                        () => aiRepository.getMessage(conversation.id, userMessageId),
                    );
                    if (!persistedUserMessage) {
                        throw createPersistenceError(error, "user_message_save");
                    }
                }
            }

            const generationStartedAt = Date.now();
            let replyOutput;
            try {
                replyOutput = await geminiProvider.generateReply({
                    userMessage,
                    studentContext,
                    conversationHistory,
                    requestId,
                    deadlineAt,
                });
            } finally {
                generationDurationMs = Date.now() - generationStartedAt;
            }
            modelUsed = replyOutput.modelUsed;
            fallbackAttempted = Boolean(modelUsed && modelUsed !== geminiProvider.config.model);

            try {
                await withPersistenceTiming(
                    "assistant_message_save",
                    () => aiRepository.saveMessage(
                        conversation.id,
                        "ASSISTANT",
                        replyOutput.reply,
                        assistantMessageId,
                    ),
                );
            } catch (error) {
                if (error?.code !== "P2002") throw error;
                const persistedReply = await withPersistenceTiming(
                    "assistant_message_race_check",
                    () => aiRepository.getMessage(conversation.id, assistantMessageId),
                );
                if (!persistedReply) {
                    throw createPersistenceError(error, "assistant_message_save");
                }
                replyOutput = { ...replyOutput, reply: persistedReply.content };
            }

            finalCode = "SUCCESS";
            finalOutcome = "success";
            return replyOutput;
        } catch (error) {
            const isDatabaseError = error?.name?.startsWith("Prisma") || /^P\d{4}$/.test(String(error?.code || ""));
            finalCode = String(error?.code || "").startsWith("AI_")
                ? error.code
                : isDatabaseError ? "AI_DATABASE_ERROR" : "AI_SERVICE_ERROR";
            fallbackAttempted = Boolean(error?.fallbackAttempted || fallbackAttempted);
            throw error;
        } finally {
            const logData = {
                event: "ai_service_request_complete",
                requestId,
                model: modelUsed,
                fallbackAttempted,
                generationDurationMs,
                persistenceDurationMs,
                totalRequestDurationMs: Date.now() - startedAt,
                finalOutcome,
                errorClassification: finalOutcome === "success" ? null : finalCode,
                ...(finalOutcome === "failure" && persistenceStage ? { persistenceStage } : {}),
            };
            if (finalOutcome === "failure") {
                logger.warn(logData, "Assistant AI service request failed");
            } else {
                logger.info(logData, "Assistant AI service request completed");
            }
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
