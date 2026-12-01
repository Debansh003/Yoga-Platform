import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import pinoHttp from 'pino-http'
import prisma from './config/prisma.js'
import { logger, REDACT_PATHS } from './lib/logger.js'
import publicRoutes from './routes/publicRoutes.js'
import studentRoutes from './routes/studentRoutes.js'
import instructorRoutes from './routes/instructorRoutes.js'
import adminRoutes from './routes/adminRoutes.js'
import { handleRazorpayWebhook } from './controllers/razorpayWebhookController.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'

const app = express()

const configuredOrigins = process.env.CLIENT_ORIGIN || process.env.CLIENT_URL
const allowedOrigins = (configuredOrigins || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173'))
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)

if (process.env.NODE_ENV === 'production' && allowedOrigins.length === 0) {
  throw new Error('Set CLIENT_ORIGIN (or CLIENT_URL) to the production frontend origin.')
}

app.disable('x-powered-by')
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error(`CORS blocked origin: ${origin}`))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'If-Match', 'x-admin-bootstrap-token', 'x-razorpay-signature', 'x-razorpay-event-id'],
}))
app.use(pinoHttp({
  logger,
  redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
}))

// Razorpay signs the exact raw request bytes. This route MUST be registered
// before express.json() and must not receive a parsed JSON body.
app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json', limit: '2mb' }), handleRazorpayWebhook)

app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: false, limit: '2mb' }))

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    return res.status(200).json({ status: 'ok', service: 'zenflow-api', database: 'connected' })
  } catch {
    return res.status(503).json({ status: 'degraded', service: 'zenflow-api', database: 'unavailable' })
  }
})

app.use('/api', publicRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/instructor', instructorRoutes)
app.use('/api', studentRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
