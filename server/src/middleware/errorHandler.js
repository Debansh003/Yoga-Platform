import { ZodError } from 'zod'
import { Prisma } from '@prisma/client'

export function notFoundHandler(req, res) {
  return res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}`, code: 'NOT_FOUND' })
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error instanceof ZodError) {
    return res.status(400).json({ error: error.issues?.[0]?.message || 'Validation error', issues: error.issues })
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') return res.status(404).json({ error: 'Requested record was not found.' })
    if (error.code === 'P2002') return res.status(409).json({ error: 'A record with this value already exists.' })
    if (error.code === 'P2003') return res.status(400).json({ error: 'The request references a related record that does not exist.' })
  }
  const status = Number.isInteger(error.statusCode) ? error.statusCode : Number.isInteger(error.status) ? error.status : 500
  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, error)
  return res.status(status).json({
    error: status >= 500 && process.env.NODE_ENV === 'production' ? 'Internal server error.' : (error.message || 'Internal server error.'),
    ...(error.code ? { code: error.code } : {}),
  })
}
