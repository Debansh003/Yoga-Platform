import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const projectRootEnv = path.resolve(currentDir, '../../.env')
dotenv.config({ path: projectRootEnv })

const { default: app } = await import('./app.js')
const port = Number(process.env.PORT || 4000)
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`ZenFlow Express API listening on 0.0.0.0:${port}`)
})

server.on('error', (error) => {
  console.error(`Unable to start API server on port ${port}: ${error.message}`)
  process.exitCode = 1
})

let isShuttingDown = false
async function shutdown(signal) {
  if (isShuttingDown) return
  isShuttingDown = true
  console.log(`${signal} received; shutting down API server...`)
  const forceExit = setTimeout(() => {
    console.error('API server shutdown timed out.')
    process.exit(1)
  }, 10_000)
  forceExit.unref()

  server.close(async () => {
    try {
      const { default: prisma } = await import('./config/prisma.js')
      await prisma.$disconnect()
    } catch (error) {
      console.error(`Unable to disconnect Prisma cleanly: ${error.message}`)
      process.exitCode = 1
    } finally {
      clearTimeout(forceExit)
    }
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
