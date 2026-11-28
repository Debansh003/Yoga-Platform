import { prisma } from "../prisma.js";
/**
 * Executes a multi-step database write inside an atomic Prisma transaction.
 * Isolates Prisma access from domain services.
 */
export async function runTransaction(action, options) {
    return prisma.$transaction(async (tx) => {
        return action(tx);
    }, options);
}
