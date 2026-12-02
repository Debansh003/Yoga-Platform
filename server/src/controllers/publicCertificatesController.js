import prisma from '../config/prisma.js'
import { logger } from '../lib/logger.js'
import { checkRateLimit } from '../middleware/rateLimit.js'
import { isValidCertificateCodeFormat } from '../modules/certificates/certificates.codes.js'

function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim()
  }
  return req.ip || 'unknown'
}

export async function verifyCertificateByCode(req, res, database = prisma, deps = {}) {
  try {
    const rateLimiter = deps.checkRateLimit || checkRateLimit
    rateLimiter(`cert-verify:${getClientIp(req)}`, 30, 60_000)

    const rawCode = String(req.params?.code || '')
      .trim()
      .toUpperCase()

    res.setHeader('Cache-Control', 'no-store')

    if (!isValidCertificateCodeFormat(rawCode)) {
      return res.status(404).json({
        valid: false,
        status: 'NOT_FOUND',
        message: 'No certificate matches that verification code.',
      })
    }

    const certificate = await database.certificate.findUnique({
      where: { code: rawCode },
      select: {
        id: true,
        code: true,
        status: true,
        title: true,
        holderName: true,
        description: true,
        metrics: true,
        metadata: true,
        issuedAt: true,
        revokedAt: true,
        revokedReason: true,
        pdfSha256: true,
        milestone: {
          select: { name: true, type: true, threshold: true },
        },
        template: {
          select: { issuerName: true, signerName: true, signerTitle: true },
        },
      },
    })

    if (!certificate) {
      return res.status(404).json({
        valid: false,
        status: 'NOT_FOUND',
        message: 'No certificate matches that verification code.',
      })
    }

    await database.certificate.update({
      where: { id: certificate.id },
      data: {
        verifyCount: { increment: 1 },
        lastVerifiedAt: new Date(),
      },
    })

    const isRevoked = certificate.status === 'REVOKED'
    const metrics =
      certificate.metrics && typeof certificate.metrics === 'object'
        ? {
            classes: certificate.metrics.classes ?? null,
            hours: certificate.metrics.hours ?? null,
            streak: certificate.metrics.streak ?? null,
          }
        : null

    return res.status(200).json({
      valid: !isRevoked,
      status: certificate.status,
      code: certificate.code,
      title: certificate.title,
      holderName: certificate.holderName,
      description: certificate.description,
      milestoneName:
        certificate.milestone?.name || certificate.metadata?.milestoneName || null,
      metrics,
      issuerName: certificate.template?.issuerName || 'ZenFlow Yoga',
      signerName: certificate.template?.signerName || 'Meera Kapoor',
      signerTitle: certificate.template?.signerTitle || 'Head of Practice, ZenFlow',
      issuedAt:
        certificate.issuedAt instanceof Date
          ? certificate.issuedAt.toISOString()
          : certificate.issuedAt,
      revokedAt: isRevoked
        ? certificate.revokedAt instanceof Date
          ? certificate.revokedAt.toISOString()
          : certificate.revokedAt || null
        : null,
      revokedReason: isRevoked
        ? certificate.revokedReason || 'Revoked by administrator'
        : null,
      pdfSha256: certificate.pdfSha256 || null,
    })
  } catch (error) {
    if (error?.statusCode === 429) {
      return res.status(429).json({
        error: error.message,
        code: error.code || 'RATE_LIMITED',
      })
    }
    logger.error({ err: error?.message }, 'GET /api/certificates/verify/:code failed')
    return res.status(500).json({ error: 'Unable to verify certificate right now.' })
  }
}
