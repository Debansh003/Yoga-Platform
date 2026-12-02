import crypto from 'node:crypto'
import prisma from '../../config/prisma.js'

export class CertificatesRepository {
  constructor(db = prisma) {
    this.db = db
  }

  async acquireUserLock(tx, userId) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`cert_user:${userId}`}, 0))`
  }

  async findUserBasic(db, userId) {
    return db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        locale: true,
        timezone: true,
        deletedAt: true,
      },
    })
  }

  async findActiveMilestones(db, milestoneIds = null) {
    return db.milestone.findMany({
      where: {
        isActive: true,
        ...(Array.isArray(milestoneIds) && milestoneIds.length > 0
          ? { id: { in: milestoneIds } }
          : {}),
      },
      include: {
        template: {
          select: {
            id: true,
            version: true,
            isActive: true,
            issuerName: true,
          },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { threshold: 'asc' }],
    })
  }

  async findMilestoneById(db, milestoneId) {
    return db.milestone.findUnique({
      where: { id: milestoneId },
      include: {
        template: {
          select: {
            id: true,
            version: true,
            isActive: true,
            issuerName: true,
          },
        },
      },
    })
  }

  async findDefaultTemplate(db) {
    const preferred = await db.certificateTemplate.findFirst({
      where: { isDefault: true, isActive: true },
      select: { id: true, version: true, issuerName: true },
    })
    if (preferred) return preferred

    return db.certificateTemplate.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, version: true, issuerName: true },
    })
  }

  async findIssuedMilestoneIds(db, userId) {
    const existing = await db.certificate.findMany({
      where: {
        userId,
        milestoneId: { not: null },
      },
      select: { milestoneId: true },
    })
    return new Set(existing.map((row) => row.milestoneId).filter(Boolean))
  }

  async codeExists(db, code) {
    const row = await db.certificate.findUnique({
      where: { code },
      select: { id: true },
    })
    return Boolean(row)
  }

  /**
   * Inserts an issued certificate idempotently using `ON CONFLICT ("userId", "milestoneId") DO NOTHING`.
   */
  async insertIssuedCertificateIdempotent(tx, data) {
    const id = data.id || `cert_${crypto.randomBytes(12).toString('hex')}`
    const now = data.now instanceof Date ? data.now : new Date()
    const metricsJson = JSON.stringify(data.metrics ?? null)
    const metadataJson = JSON.stringify(data.metadata ?? null)

    const rows = await tx.$queryRaw`
      INSERT INTO "Certificate" (
        "id",
        "code",
        "userId",
        "milestoneId",
        "templateId",
        "templateVersion",
        "title",
        "holderName",
        "description",
        "locale",
        "metrics",
        "metadata",
        "status",
        "renderStatus",
        "issuedAt",
        "createdAt",
        "updatedAt"
      )
      VALUES (
        ${id},
        ${data.code},
        ${data.userId},
        ${data.milestoneId},
        ${data.templateId ?? null},
        ${Number(data.templateVersion || 1)},
        ${data.title},
        ${data.holderName},
        ${data.description},
        ${data.locale || 'en'}::"Locale",
        ${metricsJson}::jsonb,
        ${metadataJson}::jsonb,
        'ISSUED'::"CertificateStatus",
        'READY'::"CertificateRenderStatus",
        ${now},
        ${now},
        ${now}
      )
      ON CONFLICT ("userId", "milestoneId") DO NOTHING
      RETURNING "id", "code", "status", "renderStatus", "issuedAt"
    `

    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }

  async createCertificateEvent(tx, { certificateId, type, actorId = null, metadata = null }) {
    return tx.certificateEvent.create({
      data: {
        certificateId,
        type,
        actorId,
        metadata,
      },
    })
  }

  async createCertificateEvents(tx, events) {
    if (!events?.length) return { count: 0 }
    return tx.certificateEvent.createMany({ data: events })
  }

  async enqueueRenderJob(tx, { certificateId, userId, reason = 'issued' }) {
    return tx.outboxJob.create({
      data: {
        type: 'certificate.render',
        payload: {
          certificateId,
          userId,
          reason,
        },
      },
    })
  }

  async enqueueRenderJobs(tx, jobs) {
    if (!jobs?.length) return { count: 0 }
    return tx.outboxJob.createMany({
      data: jobs.map((payload) => ({
        type: 'certificate.render',
        payload,
      })),
    })
  }

  async createAuditLog(tx, { actorId, action, entity, entityId, metadata = null }) {
    return tx.auditLog.create({
      data: {
        actorId,
        action,
        entity,
        entityId,
        metadata,
      },
    })
  }

  async findBackfillCandidateUsers(db, milestoneId, { afterId = null, take = 50 } = {}) {
    return db.user.findMany({
      where: {
        deletedAt: null,
        ...(afterId ? { id: { gt: afterId } } : {}),
        certificatesOwned: {
          none: { milestoneId },
        },
        attendanceRecords: {
          some: {
            status: { in: ['ATTENDED', 'LATE'] },
          },
        },
      },
      select: {
        id: true,
        name: true,
        timezone: true,
      },
      orderBy: { id: 'asc' },
      take,
    })
  }
}

export const certificatesRepository = new CertificatesRepository()
