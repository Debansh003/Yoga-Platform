import prisma from '../../config/prisma.js'

export class OutboxRepository {
  constructor(db = prisma) {
    this.db = db
  }

  async releaseStaleLocks(staleAfterMs = 5 * 60_000) {
    const cutoff = new Date(Date.now() - staleAfterMs)
    return this.db.outboxJob.updateMany({
      where: {
        status: 'PROCESSING',
        lockedAt: { lt: cutoff },
      },
      data: {
        status: 'PENDING',
        lockedAt: null,
      },
    })
  }

  async claimPendingBatch(batchSize = 10) {
    const limit = Math.max(1, Math.min(50, Number(batchSize) || 10))
    return this.db.$transaction(async (tx) => {
      const candidates = await tx.$queryRaw`
        SELECT "id"
        FROM "OutboxJob"
        WHERE "status" = 'PENDING'
          AND "runAt" <= NOW()
        ORDER BY "runAt" ASC, "createdAt" ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      `

      const ids = candidates.map((row) => row.id)
      if (ids.length === 0) return []

      const now = new Date()
      await tx.outboxJob.updateMany({
        where: { id: { in: ids } },
        data: {
          status: 'PROCESSING',
          lockedAt: now,
          attempts: { increment: 1 },
        },
      })

      return tx.outboxJob.findMany({
        where: { id: { in: ids } },
        orderBy: { createdAt: 'asc' },
      })
    })
  }

  async markCompleted(jobId) {
    return this.db.outboxJob.update({
      where: { id: jobId },
      data: {
        status: 'COMPLETED',
        lockedAt: null,
        completedAt: new Date(),
        lastError: null,
      },
    })
  }

  async markFailedOrRetry(job, errorMessage) {
    const attempts = Number(job.attempts || 1)
    const maxAttempts = Number(job.maxAttempts || 5)
    const exhausted = attempts >= maxAttempts
    const backoffMs = Math.min(60_000 * 2 ** Math.max(0, attempts - 1), 3_600_000)

    return this.db.outboxJob.update({
      where: { id: job.id },
      data: {
        status: exhausted ? 'FAILED' : 'PENDING',
        lockedAt: null,
        runAt: exhausted ? job.runAt : new Date(Date.now() + backoffMs),
        lastError: String(errorMessage || 'Unknown worker error').slice(0, 1000),
      },
    })
  }

  async findUserBasic(userId) {
    return this.db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, locale: true },
    })
  }

  async hasWelcomeNotification(userId, kind) {
    const existing = await this.db.notification.findFirst({
      where: {
        userId,
        type: 'ANNOUNCEMENT',
        payload: { path: ['kind'], equals: kind },
      },
      select: { id: true },
    })
    return Boolean(existing)
  }

  async createInAppWelcome({ userId, title, body, kind, actionUrl = '/welcome' }) {
    return this.db.notification.create({
      data: {
        userId,
        type: 'ANNOUNCEMENT',
        channel: 'IN_APP',
        title,
        body,
        payload: { kind, actionUrl },
        status: 'SENT',
        sentAt: new Date(),
      },
    })
  }
}

export const outboxRepository = new OutboxRepository()
