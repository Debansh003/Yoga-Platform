import prisma from '../../config/prisma.js'
import { env } from '../../lib/env.js'
import { logger } from '../../lib/logger.js'
import { generateCertificatePdf } from './pdf.generator.js'

function formatSafeErrorMessage(error) {
  const raw = String(error?.message || error || 'Certificate render error')
  return raw.replace(/https?:\/\/\S+/gi, '[URL]').slice(0, 600)
}

/**
 * Generates deterministic PDF checksums in memory (without storing PDF files) and notifies the student.
 */
export async function handleCertificateRenderJob(payload, jobMeta = {}, deps = {}) {
  const certificateId = payload?.certificateId
  if (!certificateId) {
    return { skipped: true, reason: 'missing_certificate_id' }
  }

  const db = deps.db || prisma
  const renderPdf = deps.generateCertificatePdf ?? generateCertificatePdf
  const log = deps.logger || logger
  const maxAttempts = Number(jobMeta?.maxAttempts || env.CERTIFICATE_MAX_RENDER_ATTEMPTS || 5)
  const currentAttempt = Math.max(1, Number(jobMeta?.attempts || 1))

  const certificate = await db.certificate.findUnique({
    where: { id: certificateId },
    include: {
      milestone: {
        select: { id: true, key: true, name: true, certificateTitle: true },
      },
      template: true,
    },
  })

  if (!certificate) {
    return { skipped: true, reason: 'not_found' }
  }

  if (certificate.status === 'REVOKED') {
    return { skipped: true, reason: 'revoked' }
  }

  await db.$transaction(async (tx) => {
    await tx.certificate.update({
      where: { id: certificate.id },
      data: {
        renderAttempts: currentAttempt,
      },
    })
    await tx.certificateEvent.create({
      data: {
        certificateId: certificate.id,
        type: 'RENDER_STARTED',
        metadata: { attempt: currentAttempt, maxAttempts },
      },
    })
  })

  try {
    const rendered = await renderPdf({
      certificate,
      milestone: certificate.milestone,
      template: certificate.template,
      assets: {},
      baseUrl: env.PUBLIC_APP_URL,
    })

    await db.$transaction(async (tx) => {
      await tx.certificate.update({
        where: { id: certificate.id },
        data: {
          renderStatus: 'READY',
          pdfPath: null,
          pdfSha256: rendered.sha256,
          pdfSizeBytes: rendered.sizeBytes,
          lastRenderError: null,
        },
      })

      await tx.certificateEvent.create({
        data: {
          certificateId: certificate.id,
          type: 'RENDER_SUCCEEDED',
          metadata: {
            attempt: currentAttempt,
            sha256: rendered.sha256,
            sizeBytes: rendered.sizeBytes,
            mode: 'on_demand_stateless',
          },
        },
      })

      const alreadyNotified = await tx.notification.findFirst({
        where: {
          userId: certificate.userId,
          type: 'ANNOUNCEMENT',
          payload: { path: ['certificateId'], equals: certificate.id },
        },
        select: { id: true },
      })

      if (!alreadyNotified) {
        await tx.notification.create({
          data: {
            userId: certificate.userId,
            type: 'ANNOUNCEMENT',
            channel: 'IN_APP',
            title: `Congratulations! Earned ${certificate.milestone?.name || certificate.title}`,
            body: `Your certificate (${certificate.code}) is ready to view and download.`,
            payload: {
              kind: 'certificate_issued',
              certificateId: certificate.id,
              code: certificate.code,
              actionUrl: '/dashboard/certificates',
            },
          },
        })

        await tx.certificateEvent.create({
          data: {
            certificateId: certificate.id,
            type: 'EMAILED',
            metadata: { channel: 'in_app' },
          },
        })
      }
    })

    log.info(
      { certificateId: certificate.id, code: certificate.code, sizeBytes: rendered.sizeBytes },
      'Certificate PDF verified in memory and notification recorded',
    )

    return {
      rendered: true,
      certificateId: certificate.id,
      sha256: rendered.sha256,
      sizeBytes: rendered.sizeBytes,
    }
  } catch (error) {
    const safeError = formatSafeErrorMessage(error)
    const exhausted = currentAttempt >= maxAttempts

    await db.$transaction(async (tx) => {
      await tx.certificate.update({
        where: { id: certificate.id },
        data: {
          renderStatus: exhausted ? 'FAILED' : 'READY',
          lastRenderError: safeError,
        },
      })
      await tx.certificateEvent.create({
        data: {
          certificateId: certificate.id,
          type: 'RENDER_FAILED',
          metadata: { attempt: currentAttempt, maxAttempts, exhausted, error: safeError },
        },
      })
    })

    log.error(
      { certificateId: certificate.id, attempt: currentAttempt, exhausted, err: safeError },
      'Certificate PDF checksum/notification job failed',
    )
    throw error
  }
}
