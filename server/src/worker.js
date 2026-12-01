import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(currentDir, '../../.env') })

const { logger } = await import('./lib/logger.js')
const { outboxService } = await import('./modules/outbox/outbox.service.js')
const { default: prisma } = await import('./config/prisma.js')

const POLL_INTERVAL_MS = Math.max(
  1000,
  Number.parseInt(process.env.OUTBOX_POLL_INTERVAL_MS || '5000', 10) || 5000,
)

let shuttingDown = false
let timer = null

export async function runOutboxTick() {
  return outboxService.runBatch(10)
}

async function loop() {
  if (shuttingDown) return
  try {
    const result = await runOutboxTick()
    if (result.claimed > 0) {
      logger.info(result, 'Processed outbox batch')
    }
  } catch (error) {
    logger.error({ err: error?.message }, 'Outbox worker batch error')
  } finally {
    if (!shuttingDown) {
      timer = setTimeout(loop, POLL_INTERVAL_MS)
      timer.unref()
    }
  }
}

async function shutdown(signal) {
  if (shuttingDown) return
  shuttingDown = true
  logger.info({ signal }, 'Shutting down outbox worker')
  if (timer) clearTimeout(timer)
  await prisma.$disconnect().catch(() => {})
  process.exit(0)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  logger.info({ pollIntervalMs: POLL_INTERVAL_MS }, 'ZenFlow outbox worker started')
  loop()
}
