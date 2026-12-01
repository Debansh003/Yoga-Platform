import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(scriptDir, '../..')
const envPath = path.join(projectRoot, '.env')
const envResult = dotenv.config({ path: envPath })

if (envResult.error) {
  console.error('Gemini test blocked: the project-root .env could not be loaded.')
  process.exitCode = 1
} else {
  const { aiConfig } = await import('../src/modules/ai/ai.config.js')

  if (!aiConfig.isConfigured()) {
    console.error('Gemini test blocked: GEMINI_API_KEY is not configured in the project-root .env.')
    process.exitCode = 1
  } else {
    const { geminiProvider } = await import('../src/modules/ai/providers/gemini.provider.js')

    try {
      const startedAt = Date.now()
      const result = await geminiProvider.generateReply({
        userMessage: 'Explain three beginner-friendly yoga poses and how to perform them safely.',
        studentContext: {
          studentName: 'Practitioner',
          experienceLevel: 'BEGINNER',
          activePlanName: null,
          creditsRemaining: null,
          upcomingBookings: [],
          availableClasses: [],
        },
        conversationHistory: [],
      })

      console.log(`Gemini request succeeded: source=${result.source}, model=${result.modelUsed}, elapsedMs=${Date.now() - startedAt}, replyLength=${result.reply.length}`)
    } catch (error) {
      console.error(
        `Gemini request failed: ${error?.code || 'AI_PROVIDER_ERROR'} (HTTP ${error?.statusCode || 'unknown'}).`,
      )
      process.exitCode = 1
    }
  }
}
