import prisma from '../config/prisma.js'

export async function getAdminAuditLogs(req, res) {
  try {
    const action = typeof req.query.action === 'string' ? req.query.action.trim() : ''
    const entity = typeof req.query.entity === 'string' ? req.query.entity.trim() : ''
    const parsedLimit = Number.parseInt(req.query.limit, 10)
    const limit = Math.min(Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 50, 100)

    const logs = await prisma.auditLog.findMany({
      where: {
        ...(action ? { action: { contains: action, mode: 'insensitive' } } : {}),
        ...(entity ? { entity: { equals: entity, mode: 'insensitive' } } : {}),
      },
      include: { actor: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return res.status(200).json({
      auditLogs: logs.map((log) => ({
        id: log.id,
        action: log.action,
        entity: log.entity,
        entityId: log.entityId,
        metadata: log.metadata,
        ip: log.ip,
        createdAt: log.createdAt,
        actor: log.actor,
      })),
    })
  } catch (error) {
    console.error('GET /api/admin/audit error:', error)
    return res.status(500).json({ error: 'Unable to retrieve audit records.' })
  }
}
