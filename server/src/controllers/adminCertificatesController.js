import { z } from 'zod'
import prisma from '../config/prisma.js'
import { env } from '../lib/env.js'
import { logger } from '../lib/logger.js'
import {
  generateCertificateCode,
  renderCertificateBody,
  sanitizeHolderName,
} from '../modules/certificates/certificates.codes.js'
import { certificatesService } from '../modules/certificates/certificates.service.js'
import { DEFAULT_LAYOUT, generateCertificatePdf } from '../modules/certificates/pdf.generator.js'

const milestoneCreateSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9_]+$/i, 'Key must use letters, numbers, or underscores'),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional().nullable(),
  type: z.enum(['CLASS_COUNT', 'TOTAL_HOURS', 'STREAK_DAYS']),
  threshold: z.coerce.number().int().min(1).max(100000),
  templateId: z.string().trim().min(1).optional().nullable(),
  certificateTitle: z.string().trim().min(2).max(140).default('Certificate of Completion'),
  bodyTemplate: z.string().trim().min(10).max(1000),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
})

const milestoneUpdateSchema = milestoneCreateSchema.omit({ key: true }).partial()

const backfillSchema = z.object({
  dryRun: z.boolean().default(true),
  batchSize: z.coerce.number().int().min(1).max(200).default(50),
  sampleLimit: z.coerce.number().int().min(1).max(25).default(10),
})

const layoutSchema = z
  .object({
    pageSize: z
      .object({
        width: z.coerce.number().min(300).max(2000).optional(),
        height: z.coerce.number().min(300).max(2000).optional(),
      })
      .optional(),
    margins: z
      .object({
        top: z.coerce.number().min(36).max(120).optional(),
        right: z.coerce.number().min(36).max(120).optional(),
        bottom: z.coerce.number().min(36).max(120).optional(),
        left: z.coerce.number().min(36).max(120).optional(),
      })
      .optional(),
    colors: z
      .object({
        background: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        primary: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        sageTint: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        gold: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        text: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        muted: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      })
      .optional(),
    fonts: z
      .object({
        titleSize: z.coerce.number().min(18).max(48).optional(),
        holderNameSize: z.coerce.number().min(20).max(54).optional(),
        bodySize: z.coerce.number().min(10).max(24).optional(),
      })
      .optional(),
    showWatermark: z.boolean().optional(),
    showSeal: z.boolean().optional(),
  })
  .optional()

const templateCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  issuerName: z.string().trim().min(2).max(120).default('ZenFlow Yoga'),
  signerName: z.string().trim().max(120).optional().nullable(),
  signerTitle: z.string().trim().max(160).optional().nullable(),
  layout: layoutSchema,
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
})

const templateUpdateSchema = templateCreateSchema.partial()

const reasonSchema = z.object({
  reason: z.string().trim().min(5, 'Please provide a brief audit reason (min 5 chars)').max(500),
})

const manualIssueSchema = z.object({
  userId: z.string().trim().min(1),
  milestoneId: z.string().trim().min(1).optional().nullable(),
  title: z.string().trim().min(2).max(140).optional(),
  holderName: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().min(10).max(1000).optional(),
  reason: z.string().trim().min(5).max(500),
})

function mergeTemplateLayout(existing, incoming) {
  const base = existing && typeof existing === 'object' ? existing : DEFAULT_LAYOUT
  if (!incoming || typeof incoming !== 'object') return base
  return {
    ...base,
    ...incoming,
    pageSize: { ...(base.pageSize || DEFAULT_LAYOUT.pageSize), ...(incoming.pageSize || {}) },
    margins: { ...(base.margins || DEFAULT_LAYOUT.margins), ...(incoming.margins || {}) },
    colors: { ...(base.colors || DEFAULT_LAYOUT.colors), ...(incoming.colors || {}) },
    fonts: { ...(base.fonts || DEFAULT_LAYOUT.fonts), ...(incoming.fonts || {}) },
  }
}

export async function getAdminMilestones(_req, res, database = prisma) {
  try {
    const milestones = await database.milestone.findMany({
      include: {
        template: {
          select: { id: true, name: true, version: true, isDefault: true, isActive: true },
        },
        _count: {
          select: { certificates: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { threshold: 'asc' }],
    })

    return res.status(200).json({ milestones })
  } catch (error) {
    logger.error({ err: error?.message }, 'GET /api/admin/milestones failed')
    return res.status(500).json({ error: 'Unable to load milestones.' })
  }
}

export async function createAdminMilestone(req, res, database = prisma) {
  const parsed = milestoneCreateSchema.safeParse(req.body || {})
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid milestone fields.',
      issues: parsed.error.issues,
    })
  }

  try {
    const data = parsed.data
    const created = await database.$transaction(async (tx) => {
      const milestone = await tx.milestone.create({
        data: {
          ...data,
          templateId: data.templateId || null,
        },
        include: {
          template: { select: { id: true, name: true, version: true } },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_MILESTONE_CREATE',
          entity: 'Milestone',
          entityId: milestone.id,
          metadata: { key: milestone.key, type: milestone.type, threshold: milestone.threshold },
        },
      })
      return milestone
    })

    return res.status(201).json({ milestone: created })
  } catch (error) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ error: 'A milestone with this key already exists.' })
    }
    logger.error({ err: error?.message }, 'POST /api/admin/milestones failed')
    return res.status(500).json({ error: 'Unable to create milestone.' })
  }
}

export async function updateAdminMilestone(req, res, database = prisma) {
  const parsed = milestoneUpdateSchema.safeParse(req.body || {})
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid milestone update fields.',
      issues: parsed.error.issues,
    })
  }

  try {
    const existing = await database.milestone.findUnique({ where: { id: req.params.id } })
    if (!existing) {
      return res.status(404).json({ error: 'Milestone not found.' })
    }

    const updated = await database.$transaction(async (tx) => {
      const milestone = await tx.milestone.update({
        where: { id: req.params.id },
        data: parsed.data,
        include: {
          template: { select: { id: true, name: true, version: true } },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_MILESTONE_UPDATE',
          entity: 'Milestone',
          entityId: milestone.id,
          metadata: { key: milestone.key, changes: Object.keys(parsed.data) },
        },
      })

      return milestone
    })

    return res.status(200).json({ milestone: updated })
  } catch (error) {
    logger.error({ err: error?.message, milestoneId: req.params?.id }, 'PATCH /api/admin/milestones/:id failed')
    return res.status(500).json({ error: 'Unable to update milestone.' })
  }
}

export async function backfillAdminMilestone(req, res, service = certificatesService) {
  const parsed = backfillSchema.safeParse(req.body || {})
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid backfill options.' })
  }

  try {
    const result = await service.runMilestoneBackfill({
      milestoneId: req.params.id,
      dryRun: parsed.data.dryRun,
      actorId: req.dbUser.id,
      batchSize: parsed.data.batchSize,
      sampleLimit: parsed.data.sampleLimit,
    })
    return res.status(200).json(result)
  } catch (error) {
    if (error?.statusCode === 404) {
      return res.status(404).json({ error: error.message })
    }
    logger.error({ err: error?.message, milestoneId: req.params?.id }, 'POST /api/admin/milestones/:id/backfill failed')
    return res.status(500).json({ error: 'Unable to run milestone backfill.' })
  }
}

export async function getAdminCertificateTemplates(_req, res, database = prisma) {
  try {
    const templates = await database.certificateTemplate.findMany({
      include: {
        _count: {
          select: { milestones: true, certificates: true },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
    })
    return res.status(200).json({ templates })
  } catch (error) {
    logger.error({ err: error?.message }, 'GET /api/admin/certificate-templates failed')
    return res.status(500).json({ error: 'Unable to load certificate templates.' })
  }
}

export async function createAdminCertificateTemplate(req, res, database = prisma) {
  const parsed = templateCreateSchema.safeParse(req.body || {})
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid template configuration.',
      issues: parsed.error.issues,
    })
  }

  try {
    const created = await database.$transaction(async (tx) => {
      if (parsed.data.isDefault) {
        await tx.certificateTemplate.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        })
      }

      const template = await tx.certificateTemplate.create({
        data: {
          name: parsed.data.name,
          issuerName: parsed.data.issuerName,
          signerName: parsed.data.signerName || 'Meera Kapoor',
          signerTitle: parsed.data.signerTitle || 'Head of Practice, ZenFlow',
          layout: mergeTemplateLayout(DEFAULT_LAYOUT, parsed.data.layout),
          isDefault: parsed.data.isDefault,
          isActive: parsed.data.isActive,
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_CERTIFICATE_TEMPLATE_CREATE',
          entity: 'CertificateTemplate',
          entityId: template.id,
          metadata: { name: template.name, isDefault: template.isDefault },
        },
      })

      return template
    })

    return res.status(201).json({ template: created })
  } catch (error) {
    logger.error({ err: error?.message }, 'POST /api/admin/certificate-templates failed')
    return res.status(500).json({ error: 'Unable to create certificate template.' })
  }
}

export async function updateAdminCertificateTemplate(req, res, database = prisma) {
  const parsed = templateUpdateSchema.safeParse(req.body || {})
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid template update fields.',
      issues: parsed.error.issues,
    })
  }

  try {
    const existing = await database.certificateTemplate.findUnique({ where: { id: req.params.id } })
    if (!existing) {
      return res.status(404).json({ error: 'Certificate template not found.' })
    }

    if (existing.isDefault && parsed.data.isDefault === false) {
      return res.status(400).json({
        error: 'Set another template as default instead of leaving no default template.',
      })
    }

    const updated = await database.$transaction(async (tx) => {
      if (parsed.data.isDefault) {
        await tx.certificateTemplate.updateMany({
          where: { isDefault: true, id: { not: existing.id } },
          data: { isDefault: false },
        })
      }

      const template = await tx.certificateTemplate.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.issuerName !== undefined ? { issuerName: parsed.data.issuerName } : {}),
          ...(parsed.data.signerName !== undefined ? { signerName: parsed.data.signerName } : {}),
          ...(parsed.data.signerTitle !== undefined ? { signerTitle: parsed.data.signerTitle } : {}),
          ...(parsed.data.isDefault !== undefined ? { isDefault: parsed.data.isDefault } : {}),
          ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
          ...(parsed.data.layout !== undefined
            ? { layout: mergeTemplateLayout(existing.layout, parsed.data.layout) }
            : {}),
          version: { increment: 1 },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_CERTIFICATE_TEMPLATE_UPDATE',
          entity: 'CertificateTemplate',
          entityId: template.id,
          metadata: { name: template.name, version: template.version },
        },
      })

      return template
    })

    return res.status(200).json({ template: updated })
  } catch (error) {
    logger.error({ err: error?.message, templateId: req.params?.id }, 'PATCH /api/admin/certificate-templates/:id failed')
    return res.status(500).json({ error: 'Unable to update certificate template.' })
  }
}

export async function previewAdminCertificateTemplate(req, res, database = prisma, deps = {}) {
  try {
    const template = await database.certificateTemplate.findUnique({ where: { id: req.params.id } })
    if (!template) {
      return res.status(404).json({ error: 'Certificate template not found.' })
    }

    const previewInput = req.body && typeof req.body === 'object' ? req.body : {}
    const mergedTemplate = {
      ...template,
      ...(previewInput.issuerName ? { issuerName: previewInput.issuerName } : {}),
      ...(previewInput.signerName ? { signerName: previewInput.signerName } : {}),
      ...(previewInput.signerTitle ? { signerTitle: previewInput.signerTitle } : {}),
      layout: mergeTemplateLayout(template.layout, previewInput.layout),
    }

    const renderPdf = deps.generateCertificatePdf ?? generateCertificatePdf
    const holderName = sanitizeHolderName(previewInput.holderName || 'Ananya Deshmukh')
    const rendered = await renderPdf({
      certificate: {
        code: 'ZF-PREVIEW99',
        title: previewInput.title || 'Certificate of Completion',
        holderName,
        description:
          previewInput.description ||
          'has demonstrated dedicated studio practice by completing 30 live yoga classes (24.5 hours) at ZenFlow.',
        issuedAt: new Date('2026-12-01T00:00:00.000Z'),
        metrics: { classes: 30, hours: 24.5, streak: 14 },
        metadata: { milestoneName: previewInput.milestoneName || '30-Class Practitioner' },
      },
      milestone: { name: previewInput.milestoneName || '30-Class Practitioner' },
      template: mergedTemplate,
      assets: {},
      baseUrl: env.PUBLIC_APP_URL,
    })

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', 'inline; filename="zenflow-template-preview.pdf"')
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).send(rendered.pdfBuffer)
  } catch (error) {
    logger.error({ err: error?.message, templateId: req.params?.id }, 'POST /api/admin/certificate-templates/:id/preview failed')
    return res.status(500).json({ error: 'Unable to render template preview PDF.' })
  }
}

export async function getAdminCertificatesHealth(_req, res, database = prisma) {
  try {
    const [pendingCount, renderingCount, readyCount, failedCount, oldestPending, oldestFailed] =
      await Promise.all([
        database.certificate.count({ where: { status: 'ISSUED', renderStatus: 'PENDING' } }),
        database.certificate.count({ where: { status: 'ISSUED', renderStatus: 'RENDERING' } }),
        database.certificate.count({ where: { status: 'ISSUED', renderStatus: 'READY' } }),
        database.certificate.count({ where: { renderStatus: 'FAILED' } }),
        database.certificate.findFirst({
          where: { status: 'ISSUED', renderStatus: 'PENDING' },
          orderBy: { createdAt: 'asc' },
          select: { id: true, code: true, createdAt: true },
        }),
        database.certificate.findFirst({
          where: { renderStatus: 'FAILED' },
          orderBy: { updatedAt: 'asc' },
          select: { id: true, code: true, lastRenderError: true, updatedAt: true },
        }),
      ])

    return res.status(200).json({
      pendingCount,
      renderingCount,
      readyCount,
      failedCount,
      oldestPending,
      oldestFailed,
    })
  } catch (error) {
    logger.error({ err: error?.message }, 'GET /api/admin/certificates/health failed')
    return res.status(500).json({ error: 'Unable to load certificate health stats.' })
  }
}

export async function getAdminCertificates(req, res, database = prisma) {
  try {
    const q = String(req.query?.q || '').trim()
    const status = String(req.query?.status || '').trim().toUpperCase()
    const renderStatus = String(req.query?.renderStatus || '').trim().toUpperCase()
    const milestoneId = String(req.query?.milestoneId || '').trim()
    const page = Math.max(1, Number(req.query?.page) || 1)
    const limit = Math.max(1, Math.min(100, Number(req.query?.limit) || 25))
    const skip = (page - 1) * limit

    const where = {
      ...(status && ['ISSUED', 'REVOKED'].includes(status) ? { status } : {}),
      ...(renderStatus && ['PENDING', 'RENDERING', 'READY', 'FAILED'].includes(renderStatus)
        ? { renderStatus }
        : {}),
      ...(milestoneId ? { milestoneId } : {}),
      ...(q
        ? {
            OR: [
              { code: { contains: q.toUpperCase(), mode: 'insensitive' } },
              { holderName: { contains: q, mode: 'insensitive' } },
              { user: { email: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    }

    const [certificates, total, issuedCount, revokedCount, failedRenderCount, pendingRenderCount] =
      await Promise.all([
        database.certificate.findMany({
          where,
          include: {
            user: { select: { id: true, name: true, email: true } },
            milestone: { select: { id: true, key: true, name: true, type: true, threshold: true } },
            template: { select: { id: true, name: true, version: true } },
          },
          orderBy: { issuedAt: 'desc' },
          skip,
          take: limit,
        }),
        database.certificate.count({ where }),
        database.certificate.count({ where: { status: 'ISSUED' } }),
        database.certificate.count({ where: { status: 'REVOKED' } }),
        database.certificate.count({ where: { renderStatus: 'FAILED' } }),
        database.certificate.count({ where: { status: 'ISSUED', renderStatus: { in: ['PENDING', 'RENDERING'] } } }),
      ])

    return res.status(200).json({
      certificates,
      total,
      page,
      limit,
      stats: {
        issued: issuedCount,
        revoked: revokedCount,
        failedRender: failedRenderCount,
        pendingRender: pendingRenderCount,
      },
    })
  } catch (error) {
    logger.error({ err: error?.message }, 'GET /api/admin/certificates failed')
    return res.status(500).json({ error: 'Unable to load certificates.' })
  }
}

export async function getAdminCertificateById(req, res, database = prisma) {
  try {
    const certificate = await database.certificate.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        revokedBy: { select: { id: true, name: true, email: true } },
        milestone: true,
        template: true,
        events: {
          orderBy: { createdAt: 'desc' },
          include: {
            actor: { select: { id: true, name: true, email: true } },
          },
        },
      },
    })

    if (!certificate) {
      return res.status(404).json({ error: 'Certificate not found.' })
    }

    return res.status(200).json({ certificate })
  } catch (error) {
    logger.error({ err: error?.message, certificateId: req.params?.id }, 'GET /api/admin/certificates/:id failed')
    return res.status(500).json({ error: 'Unable to load certificate detail.' })
  }
}

export async function manualIssueAdminCertificate(req, res, database = prisma) {
  const parsed = manualIssueSchema.safeParse(req.body || {})
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid issuance payload.' })
  }

  try {
    const { userId, milestoneId, title, holderName, description, reason } = parsed.data
    const result = await database.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, locale: true, deletedAt: true },
      })
      if (!user || user.deletedAt) {
        return { error: 'Target student not found or deactivated.', status: 404 }
      }

      let milestone = null
      if (milestoneId) {
        milestone = await tx.milestone.findUnique({
          where: { id: milestoneId },
          include: { template: true },
        })
        if (!milestone) {
          return { error: 'Selected milestone not found.', status: 404 }
        }
        const existing = await tx.certificate.findUnique({
          where: { userId_milestoneId: { userId, milestoneId } },
          select: { id: true, code: true },
        })
        if (existing) {
          return {
            error: `Student already holds certificate ${existing.code} for this milestone.`,
            status: 409,
          }
        }
      }

      const template =
        (milestone?.template?.isActive ? milestone.template : null) ||
        (await tx.certificateTemplate.findFirst({ where: { isDefault: true, isActive: true } }))

      const cleanName = sanitizeHolderName(holderName || user.name)
      const certTitle = title || milestone?.certificateTitle || 'Certificate of Completion'
      const certDesc =
        description ||
        renderCertificateBody(milestone?.bodyTemplate, {
          name: cleanName,
          count: milestone?.threshold ?? 1,
          hours: milestone?.threshold ?? 1,
          streak: milestone?.threshold ?? 1,
          milestone: milestone?.name || 'Special Recognition',
        })

      const code = generateCertificateCode()
      const certificate = await tx.certificate.create({
        data: {
          code,
          userId,
          milestoneId: milestoneId || null,
          templateId: template?.id || null,
          templateVersion: template?.version || 1,
          title: certTitle,
          holderName: cleanName,
          description: certDesc,
          locale: ['en', 'hi', 'pa'].includes(user.locale) ? user.locale : 'en',
          status: 'ISSUED',
          renderStatus: 'READY',
          metadata: {
            milestoneKey: milestone?.key || null,
            milestoneName: milestone?.name || certTitle,
            reason,
            manual: true,
          },
        },
      })

      await tx.certificateEvent.create({
        data: {
          certificateId: certificate.id,
          type: 'MANUAL_ISSUE',
          actorId: req.dbUser.id,
          metadata: { reason, milestoneId: milestoneId || null },
        },
      })

      await tx.outboxJob.create({
        data: {
          type: 'certificate.render',
          payload: { certificateId: certificate.id, userId, reason: 'manual_issue' },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_CERTIFICATE_MANUAL_ISSUE',
          entity: 'Certificate',
          entityId: certificate.id,
          metadata: { code: certificate.code, targetUserId: userId, milestoneId: milestoneId || null, reason },
        },
      })

      return { certificate }
    })

    if (result.error) {
      return res.status(result.status).json({ error: result.error })
    }

    return res.status(201).json({ certificate: result.certificate })
  } catch (error) {
    logger.error({ err: error?.message }, 'POST /api/admin/certificates/issue failed')
    return res.status(500).json({ error: 'Unable to manually issue certificate.' })
  }
}

export async function revokeAdminCertificate(req, res, database = prisma) {
  const parsed = reasonSchema.safeParse(req.body || {})
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Revocation reason required.' })
  }

  try {
    const result = await database.$transaction(async (tx) => {
      const existing = await tx.certificate.findUnique({ where: { id: req.params.id } })
      if (!existing) return { error: 'Certificate not found.', status: 404 }
      if (existing.status === 'REVOKED') return { error: 'Certificate is already revoked.', status: 409 }

      const updated = await tx.certificate.update({
        where: { id: existing.id },
        data: {
          status: 'REVOKED',
          revokedAt: new Date(),
          revokedById: req.dbUser.id,
          revokedReason: parsed.data.reason,
        },
      })

      await tx.certificateEvent.create({
        data: {
          certificateId: existing.id,
          type: 'REVOKED',
          actorId: req.dbUser.id,
          metadata: { reason: parsed.data.reason },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_CERTIFICATE_REVOKE',
          entity: 'Certificate',
          entityId: existing.id,
          metadata: { code: existing.code, reason: parsed.data.reason },
        },
      })

      return { certificate: updated }
    })

    if (result.error) return res.status(result.status).json({ error: result.error })
    return res.status(200).json({ certificate: result.certificate })
  } catch (error) {
    logger.error({ err: error?.message, certificateId: req.params?.id }, 'POST /api/admin/certificates/:id/revoke failed')
    return res.status(500).json({ error: 'Unable to revoke certificate.' })
  }
}

export async function reinstateAdminCertificate(req, res, database = prisma) {
  const parsed = reasonSchema.safeParse(req.body || {})
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Reinstatement reason required.' })
  }

  try {
    const result = await database.$transaction(async (tx) => {
      const existing = await tx.certificate.findUnique({ where: { id: req.params.id } })
      if (!existing) return { error: 'Certificate not found.', status: 404 }
      if (existing.status !== 'REVOKED') {
        return { error: 'Only revoked certificates can be reinstated.', status: 409 }
      }

      const needsChecksum = !existing.pdfSha256
      const updated = await tx.certificate.update({
        where: { id: existing.id },
        data: {
          status: 'ISSUED',
          reinstatedAt: new Date(),
          revokedAt: null,
          revokedById: null,
          revokedReason: null,
          renderStatus: 'READY',
        },
      })

      await tx.certificateEvent.create({
        data: {
          certificateId: existing.id,
          type: 'REINSTATED',
          actorId: req.dbUser.id,
          metadata: { reason: parsed.data.reason },
        },
      })

      if (needsChecksum) {
        await tx.outboxJob.create({
          data: {
            type: 'certificate.render',
            payload: { certificateId: existing.id, userId: existing.userId, reason: 'reinstated' },
          },
        })
      }

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_CERTIFICATE_REINSTATE',
          entity: 'Certificate',
          entityId: existing.id,
          metadata: { code: existing.code, reason: parsed.data.reason },
        },
      })

      return { certificate: updated }
    })

    if (result.error) return res.status(result.status).json({ error: result.error })
    return res.status(200).json({ certificate: result.certificate })
  } catch (error) {
    logger.error({ err: error?.message, certificateId: req.params?.id }, 'POST /api/admin/certificates/:id/reinstate failed')
    return res.status(500).json({ error: 'Unable to reinstate certificate.' })
  }
}

export async function regenerateAdminCertificate(req, res, database = prisma) {
  try {
    const result = await database.$transaction(async (tx) => {
      const existing = await tx.certificate.findUnique({ where: { id: req.params.id } })
      if (!existing) return { error: 'Certificate not found.', status: 404 }

      const updated = await tx.certificate.update({
        where: { id: existing.id },
        data: {
          renderStatus: 'PENDING',
          renderAttempts: 0,
          lastRenderError: null,
        },
      })

      await tx.certificateEvent.create({
        data: {
          certificateId: existing.id,
          type: 'REGENERATED',
          actorId: req.dbUser.id,
          metadata: { previousRenderStatus: existing.renderStatus },
        },
      })

      await tx.outboxJob.create({
        data: {
          type: 'certificate.render',
          payload: {
            certificateId: existing.id,
            userId: existing.userId,
            reason: 'admin_regenerate',
            overwritePdf: true,
          },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_CERTIFICATE_REGENERATE',
          entity: 'Certificate',
          entityId: existing.id,
          metadata: { code: existing.code },
        },
      })

      return { certificate: updated }
    })

    if (result.error) return res.status(result.status).json({ error: result.error })
    return res.status(200).json({ certificate: result.certificate })
  } catch (error) {
    logger.error({ err: error?.message, certificateId: req.params?.id }, 'POST /api/admin/certificates/:id/regenerate failed')
    return res.status(500).json({ error: 'Unable to queue certificate regeneration.' })
  }
}

export async function resendAdminCertificateNotification(req, res, database = prisma) {
  try {
    const result = await database.$transaction(async (tx) => {
      const existing = await tx.certificate.findUnique({ where: { id: req.params.id } })
      if (!existing) return { error: 'Certificate not found.', status: 404 }
      if (existing.status !== 'ISSUED') {
        return { error: 'Notifications cannot be resent for a revoked certificate.', status: 409 }
      }

      await tx.notification.create({
        data: {
          userId: existing.userId,
          type: 'ANNOUNCEMENT',
          channel: 'IN_APP',
          title: `Your ${existing.title} is ready`,
          body: `Certificate ${existing.code} is available in your Certificates gallery.`,
          payload: {
            kind: 'certificate_issued',
            certificateId: existing.id,
            code: existing.code,
            actionUrl: '/dashboard/certificates',
          },
        },
      })

      await tx.certificateEvent.create({
        data: {
          certificateId: existing.id,
          type: 'EMAILED',
          actorId: req.dbUser.id,
          metadata: { channel: 'in_app_resend' },
        },
      })

      await tx.auditLog.create({
        data: {
          actorId: req.dbUser.id,
          action: 'ADMIN_CERTIFICATE_RESEND',
          entity: 'Certificate',
          entityId: existing.id,
          metadata: { code: existing.code },
        },
      })

      return { sent: true, code: existing.code }
    })

    if (result.error) return res.status(result.status).json({ error: result.error })
    return res.status(200).json(result)
  } catch (error) {
    logger.error({ err: error?.message, certificateId: req.params?.id }, 'POST /api/admin/certificates/:id/resend failed')
    return res.status(500).json({ error: 'Unable to resend certificate notification.' })
  }
}
