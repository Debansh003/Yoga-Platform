import prisma from '../config/prisma.js'
import { env } from '../lib/env.js'
import { logger } from '../lib/logger.js'
import { generateCertificatePdf } from '../modules/certificates/pdf.generator.js'

function mapCertificateDto(certificate) {
  return {
    id: certificate.id,
    code: certificate.code,
    title: certificate.title,
    holderName: certificate.holderName,
    description: certificate.description,
    locale: certificate.locale,
    status: certificate.status,
    renderStatus: certificate.status === 'ISSUED' ? 'READY' : certificate.renderStatus,
    metrics: certificate.metrics || null,
    issuedAt:
      certificate.issuedAt instanceof Date
        ? certificate.issuedAt.toISOString()
        : certificate.issuedAt,
    revokedAt:
      certificate.revokedAt instanceof Date
        ? certificate.revokedAt.toISOString()
        : certificate.revokedAt || null,
    revokedReason: certificate.status === 'REVOKED' ? certificate.revokedReason || null : null,
    reinstatedAt:
      certificate.reinstatedAt instanceof Date
        ? certificate.reinstatedAt.toISOString()
        : certificate.reinstatedAt || null,
    verifyCount: certificate.verifyCount ?? 0,
    pdfSizeBytes: certificate.pdfSizeBytes ?? null,
    verifyPath: `/verify/${certificate.code}`,
    milestone: certificate.milestone
      ? {
          id: certificate.milestone.id,
          key: certificate.milestone.key,
          name: certificate.milestone.name,
          type: certificate.milestone.type,
          threshold: certificate.milestone.threshold,
        }
      : null,
    issuerName: certificate.template?.issuerName || 'ZenFlow Yoga',
    signerName: certificate.template?.signerName || 'Meera Kapoor',
    signerTitle: certificate.template?.signerTitle || 'Head of Practice, ZenFlow',
  }
}

export function buildCertificateFilename(certificate) {
  const safeCode = String(certificate.code || 'certificate')
    .replace(/[^A-Z0-9-]/gi, '')
    .toUpperCase()
  return `zenflow-certificate-${safeCode}.pdf`
}

export async function getMyCertificates(req, res, database = prisma) {
  try {
    const userId = req.dbUser?.id
    if (!userId) return res.status(401).json({ error: 'Unauthorized' })

    const certificates = await database.certificate.findMany({
      where: { userId },
      include: {
        milestone: {
          select: { id: true, key: true, name: true, type: true, threshold: true },
        },
        template: {
          select: { id: true, name: true, version: true, issuerName: true, signerName: true, signerTitle: true },
        },
      },
      orderBy: { issuedAt: 'desc' },
    })

    const mapped = certificates.map(mapCertificateDto)
    const issued = mapped.filter((c) => c.status === 'ISSUED')

    return res.status(200).json({
      certificates: mapped,
      summary: {
        total: mapped.length,
        issued: issued.length,
        revoked: mapped.length - issued.length,
        ready: issued.length,
      },
    })
  } catch (error) {
    logger.error({ err: error?.message }, 'GET /api/me/certificates failed')
    return res.status(500).json({ error: 'Unable to load your certificates.' })
  }
}

export async function getMyCertificateById(req, res, database = prisma) {
  try {
    const userId = req.dbUser?.id
    if (!userId) return res.status(401).json({ error: 'Unauthorized' })

    const certificate = await database.certificate.findFirst({
      where: {
        id: req.params.id,
        userId,
      },
      include: {
        milestone: {
          select: { id: true, key: true, name: true, type: true, threshold: true },
        },
        template: {
          select: {
            id: true,
            name: true,
            version: true,
            issuerName: true,
            signerName: true,
            signerTitle: true,
          },
        },
      },
    })

    if (!certificate) {
      return res.status(404).json({ error: 'Certificate not found.' })
    }

    return res.status(200).json({ certificate: mapCertificateDto(certificate) })
  } catch (error) {
    logger.error({ err: error?.message, certificateId: req.params?.id }, 'GET /api/me/certificates/:id failed')
    return res.status(500).json({ error: 'Unable to load certificate details.' })
  }
}

/**
 * Generates the certificate PDF deterministically in memory and streams it directly to the browser.
 * No PDFs are written to server disk or uploaded to object storage buckets.
 */
export async function downloadMyCertificate(
  req,
  res,
  database = prisma,
  deps = {},
) {
  try {
    const userId = req.dbUser?.id
    if (!userId) return res.status(401).json({ error: 'Unauthorized' })

    const renderPdf = deps.generateCertificatePdf ?? generateCertificatePdf

    const certificate = await database.certificate.findFirst({
      where: {
        id: req.params.id,
        userId,
      },
      include: {
        milestone: {
          select: { id: true, key: true, name: true, certificateTitle: true },
        },
        template: true,
      },
    })

    if (!certificate) {
      return res.status(404).json({ error: 'Certificate not found.' })
    }

    if (certificate.status === 'REVOKED') {
      return res.status(403).json({
        error: 'This certificate has been revoked and cannot be downloaded.',
        code: 'CERTIFICATE_REVOKED',
      })
    }

    const filename = buildCertificateFilename(certificate)
    const rendered = await renderPdf({
      certificate,
      milestone: certificate.milestone,
      template: certificate.template,
      assets: {},
      baseUrl: env.PUBLIC_APP_URL,
    })

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).send(rendered.pdfBuffer)
  } catch (error) {
    logger.error({ err: error?.message, certificateId: req.params?.id }, 'GET /api/me/certificates/:id/download failed')
    return res.status(500).json({ error: 'Unable to generate certificate PDF.' })
  }
}
