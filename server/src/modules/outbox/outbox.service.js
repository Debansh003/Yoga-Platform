import { logger } from '../../lib/logger.js'
import { ONBOARDING_SETTINGS } from '../onboarding/onboarding.config.js'
import { geminiProvider } from '../ai/providers/gemini.provider.js'
import { handleCertificateRenderJob } from '../certificates/certificate-render.handler.js'
import { outboxRepository } from './outbox.repository.js'

const STATIC_WELCOME_COPY = {
  en: {
    title: 'Welcome to ZenFlow Sanctuary',
    body: 'Your practice profile is ready. Book your first live class from your personalized suggestions.',
  },
  hi: {
    title: 'ज़ेनफ़्लो में आपका स्वागत है',
    body: 'आपकी अभ्यास प्रोफ़ाइल तैयार है। अपने व्यक्तिगत सुझावों से पहली लाइव कक्षा बुक करें।',
  },
  pa: {
    title: 'ਜ਼ੈਨਫਲੋ ਵਿੱਚ ਜੀ ਆਇਆਂ ਨੂੰ',
    body: 'ਤੁਹਾਡਾ ਅਭਿਆਸ ਪ੍ਰੋਫਾਈਲ ਤਿਆਰ ਹੈ। ਆਪਣੀਆਂ ਸਿਫ਼ਾਰਸ਼ਾਂ ਵਿੱਚੋਂ ਪਹਿਲੀ ਲਾਈਵ ਕਲਾਸ ਬੁੱਕ ਕਰੋ।',
  },
}

export class OutboxService {
  constructor(dependencies = {}) {
    this.repository = dependencies.repository || outboxRepository
    this.aiProvider = dependencies.aiProvider || geminiProvider
    this.certificateRenderer = dependencies.certificateRenderer || handleCertificateRenderJob
    this.settings = { ...ONBOARDING_SETTINGS, ...(dependencies.settings || {}) }
  }

  async handleWelcomeJob(payload) {
    const { userId, locale = 'en', trialStarted = false } = payload || {}
    if (!userId) return { skipped: true }

    const alreadySent = await this.repository.hasWelcomeNotification(userId, 'onboarding_welcome')
    if (alreadySent) return { alreadySent: true }

    const copy = STATIC_WELCOME_COPY[locale] || STATIC_WELCOME_COPY.en
    const trialNote = trialStarted ? ' Your 7-day free trial (5 credits) is active.' : ''
    await this.repository.createInAppWelcome({
      userId,
      kind: 'onboarding_welcome',
      title: copy.title,
      body: `${copy.body}${locale === 'en' ? trialNote : ''}`,
      actionUrl: '/welcome',
    })
    return { sent: true }
  }

  async handleAiWelcomeJob(payload) {
    // Only non-sensitive preference fields are ever sent to Gemini (never limitations)
    const { userId, experienceLevel, goals = [], preferredStyles = [], preferredTimes = [], locale = 'en' } =
      payload || {}
    if (!userId) return { skipped: true }

    const alreadySent = await this.repository.hasWelcomeNotification(
      userId,
      'onboarding_ai_welcome',
    )
    if (alreadySent) return { alreadySent: true }

    const fallback = STATIC_WELCOME_COPY[locale] || STATIC_WELCOME_COPY.en
    let messageBody = fallback.body

    if (this.settings.aiWelcomeEnabled) {
      try {
        const user = await this.repository.findUserBasic(userId)
        const prompt = [
          `Write a warm 2-sentence yoga welcome note and gentle first-week suggestion in language "${locale}".`,
          'Wellness coaching tone only; never provide medical advice or mention injuries.',
          `Student name: ${user?.name || 'Practitioner'}.`,
          `Experience: ${experienceLevel || 'BEGINNER'}.`,
          `Goals: ${goals.slice(0, 4).join(', ') || 'mindfulness'}.`,
          `Preferred styles: ${preferredStyles.slice(0, 4).join(', ') || 'HATHA, YIN'}.`,
          `Preferred times: ${preferredTimes.slice(0, 3).join(', ') || 'flexible'}.`,
        ].join(' ')

        const reply = await Promise.race([
          this.aiProvider.generateReply({
            userMessage: prompt,
            studentContext: {
              userName: user?.name || 'Practitioner',
              experienceLevel: experienceLevel || 'BEGINNER',
              goals: goals.slice(0, 4),
              preferredStyles: preferredStyles.slice(0, 4),
              availableClasses: [],
            },
            conversationHistory: [],
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('AI welcome timeout')), 8_000),
          ),
        ])

        if (reply?.reply) {
          messageBody = reply.reply.slice(0, 500)
        }
      } catch (error) {
        logger.warn({ err: error?.message, userId }, 'AI welcome generation failed; falling back to static copy')
      }
    }

    await this.repository.createInAppWelcome({
      userId,
      kind: 'onboarding_ai_welcome',
      title: fallback.title,
      body: messageBody,
      actionUrl: '/welcome',
    })

    return { sent: true }
  }

  async processJob(job) {
    if (job.type === 'onboarding.welcome') {
      return this.handleWelcomeJob(job.payload)
    }
    if (job.type === 'onboarding.ai_welcome') {
      return this.handleAiWelcomeJob(job.payload)
    }
    if (job.type === 'certificate.render') {
      return this.certificateRenderer(job.payload, job)
    }
    logger.warn({ jobId: job.id, jobType: job.type }, 'Ignoring unknown outbox job type')
    return { ignored: true }
  }

  async runBatch(batchSize = 10) {
    await this.repository.releaseStaleLocks()
    const jobs = await this.repository.claimPendingBatch(batchSize)
    let completed = 0
    let failed = 0

    for (const job of jobs) {
      try {
        await this.processJob(job)
        await this.repository.markCompleted(job.id)
        completed += 1
      } catch (error) {
        await this.repository.markFailedOrRetry(job, error?.message || 'Job failed')
        failed += 1
      }
    }

    return { claimed: jobs.length, completed, failed }
  }
}

export const outboxService = new OutboxService()
