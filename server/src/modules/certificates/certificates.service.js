import prisma from '../../config/prisma.js'
import { logger } from '../../lib/logger.js'
import { NotFoundError } from '../../lib/errors.js'
import {
  generateCertificateCode,
  renderCertificateBody,
  sanitizeHolderName,
} from './certificates.codes.js'
import {
  getMetricValueForMilestone,
  getUserPracticeMetrics,
} from './certificates.metrics.js'
import {
  CertificatesRepository,
  certificatesRepository,
} from './certificates.repository.js'

const SUPPORTED_LOCALES = new Set(['en', 'hi', 'pa'])

export class CertificatesService {
  constructor(dependencies = {}) {
    this.db = dependencies.db || prisma
    this.repository = dependencies.repository || new CertificatesRepository(this.db)
    if (!dependencies.repository && dependencies.db == null) {
      this.repository = certificatesRepository
    }
    this.logger = dependencies.logger || logger
    this.computeMetrics = dependencies.computeMetrics || getUserPracticeMetrics
  }

  /**
   * Evaluates all active milestones (or filtered `milestoneIds`) inside an open Prisma transaction
   * under a per-user PostgreSQL advisory lock and inserts eligible certificates idempotently.
   */
  async evaluateMilestones(tx, userId, options = {}) {
    if (!tx || !userId) {
      return { evaluated: 0, issued: [], metrics: null }
    }

    const {
      actorId = null,
      eventType = 'ISSUED',
      reason = 'milestone_reached',
      milestoneIds = null,
      now = new Date(),
    } = options

    await this.repository.acquireUserLock(tx, userId)

    const user = await this.repository.findUserBasic(tx, userId)
    if (!user || user.deletedAt) {
      return { evaluated: 0, issued: [], metrics: null }
    }

    const [activeMilestones, alreadyIssuedIds, defaultTemplate, metrics] = await Promise.all([
      this.repository.findActiveMilestones(tx, milestoneIds),
      this.repository.findIssuedMilestoneIds(tx, userId),
      this.repository.findDefaultTemplate(tx),
      this.computeMetrics(tx, userId, user.timezone || 'Asia/Kolkata', now),
    ])

    const candidates = activeMilestones.filter((milestone) => {
      if (alreadyIssuedIds.has(milestone.id)) return false
      const value = getMetricValueForMilestone(metrics, milestone.type)
      return value >= milestone.threshold
    })

    if (candidates.length === 0) {
      return { evaluated: activeMilestones.length, issued: [], metrics }
    }

    const holderName = sanitizeHolderName(user.name)
    const locale = SUPPORTED_LOCALES.has(user.locale) ? user.locale : 'en'
    const issued = []
    const pendingEvents = []
    const pendingJobs = []

    for (const milestone of candidates) {
      const chosenTemplate =
        milestone.template && milestone.template.isActive ? milestone.template : defaultTemplate
      const templateId = chosenTemplate?.id || null
      const templateVersion = chosenTemplate?.version || 1

      const code = generateCertificateCode()

      const description = renderCertificateBody(milestone.bodyTemplate, {
        name: holderName,
        count: metrics.classes,
        hours: metrics.totalHours,
        streak: metrics.currentStreak,
        milestone: milestone.name,
      })

      const snapshotMetrics = {
        classes: metrics.classes,
        totalMinutes: metrics.totalMinutes,
        hours: metrics.totalHours,
        streak: metrics.currentStreak,
        longestStreak: metrics.longestStreak,
        evaluatedAt: now.toISOString(),
      }

      const created = await this.repository.insertIssuedCertificateIdempotent(tx, {
        code,
        userId,
        milestoneId: milestone.id,
        templateId,
        templateVersion,
        title: milestone.certificateTitle || 'Certificate of Completion',
        holderName,
        description,
        locale,
        metrics: snapshotMetrics,
        metadata: {
          milestoneKey: milestone.key,
          milestoneName: milestone.name,
          reason,
        },
        now,
      })

      if (!created) {
        continue
      }

      pendingEvents.push({
        certificateId: created.id,
        type: eventType,
        actorId,
        metadata: {
          milestoneId: milestone.id,
          milestoneKey: milestone.key,
          templateId,
          templateVersion,
          reason,
        },
      })

      pendingJobs.push({
        certificateId: created.id,
        userId,
        reason,
      })

      this.logger.info(
        {
          certificateId: created.id,
          userId,
          milestoneKey: milestone.key,
          code: created.code,
          reason,
        },
        'Issued certificate and queued PDF render job',
      )

      issued.push({
        id: created.id,
        code: created.code,
        milestoneId: milestone.id,
        milestoneKey: milestone.key,
        title: milestone.certificateTitle || 'Certificate of Completion',
      })
    }

    if (pendingEvents.length > 0) {
      await Promise.all([
        this.repository.createCertificateEvents(tx, pendingEvents),
        this.repository.enqueueRenderJobs(tx, pendingJobs),
      ])
    }

    return {
      evaluated: activeMilestones.length,
      issued,
      metrics,
    }
  }

  /**
   * Evaluates all eligible students for a specific milestone (defaults to `dryRun: true`).
   */
  async runMilestoneBackfill({
    milestoneId,
    dryRun = true,
    actorId = null,
    batchSize = 50,
    sampleLimit = 10,
  }) {
    const milestone = await this.repository.findMilestoneById(this.db, milestoneId)
    if (!milestone) {
      throw new NotFoundError('Milestone not found', 'MILESTONE_NOT_FOUND')
    }

    const boundedBatch = Math.max(1, Math.min(200, Number(batchSize) || 50))
    const boundedSample = Math.max(1, Math.min(25, Number(sampleLimit) || 10))

    let afterId = null
    let scannedCount = 0
    let eligibleCount = 0
    let issuedCount = 0
    const samples = []

    while (true) {
      const users = await this.repository.findBackfillCandidateUsers(this.db, milestoneId, {
        afterId,
        take: boundedBatch,
      })
      if (users.length === 0) break

      scannedCount += users.length
      afterId = users[users.length - 1].id

      for (const user of users) {
        const metrics = await this.computeMetrics(
          this.db,
          user.id,
          user.timezone || 'Asia/Kolkata',
        )
        const metricValue = getMetricValueForMilestone(metrics, milestone.type)
        if (metricValue < milestone.threshold) continue

        eligibleCount += 1
        if (samples.length < boundedSample) {
          samples.push({
            userId: user.id,
            holderName: sanitizeHolderName(user.name),
            metricValue,
            threshold: milestone.threshold,
          })
        }

        if (!dryRun && milestone.isActive) {
          const result = await this.db.$transaction((tx) =>
            this.evaluateMilestones(tx, user.id, {
              actorId,
              eventType: 'ISSUED',
              reason: 'admin_backfill',
              milestoneIds: [milestone.id],
            }),
          )
          issuedCount += result.issued.length
        }
      }

      if (users.length < boundedBatch) break
    }

    if (!dryRun && actorId) {
      await this.repository.createAuditLog(this.db, {
        actorId,
        action: 'CERTIFICATE_BACKFILL',
        entity: 'Milestone',
        entityId: milestone.id,
        metadata: {
          milestoneKey: milestone.key,
          scannedCount,
          eligibleCount,
          issuedCount,
        },
      })
    }

    return {
      milestone: {
        id: milestone.id,
        key: milestone.key,
        name: milestone.name,
        type: milestone.type,
        threshold: milestone.threshold,
        isActive: milestone.isActive,
      },
      dryRun: Boolean(dryRun),
      scannedCount,
      eligibleCount,
      issuedCount: dryRun ? 0 : issuedCount,
      samples,
    }
  }
}

export const certificatesService = new CertificatesService()
