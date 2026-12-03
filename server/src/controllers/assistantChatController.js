import { randomUUID } from 'node:crypto'
import aiService from '../services/aiService.js'
import { logger } from '../lib/logger.js'

const ASSISTANT_REQUEST_BUDGET_MS = 55_000

function serviceErrorResponse(error, fallbackMessage) {
  const isDatabaseError =
    error?.name?.startsWith('Prisma') || /^P\d{4}$/.test(String(error?.code || ''))
  if (isDatabaseError) {
    return {
      statusCode: 503,
      body: {
        error: 'Conversation data is temporarily unavailable. Please try again.',
        code: 'AI_DATABASE_ERROR',
      },
    }
  }

  const statusCode = Number.isInteger(error?.statusCode)
    ? error.statusCode
    : 500

  if (statusCode >= 500 && !String(error?.code || '').startsWith('AI_')) {
    return {
      statusCode,
      body: {
        error: 'The assistant could not complete this request. Please try again.',
        code: 'AI_INTERNAL_ERROR',
      },
    }
  }

  return {
    statusCode,
    body: {
      error: error?.message || fallbackMessage,
      code: error?.code || 'INTERNAL_ERROR',
    },
  }
}

function sendServiceError(res, error, fallbackMessage) {
  const result = serviceErrorResponse(error, fallbackMessage)
  return res.status(result.statusCode).json(result.body)
}

/**
 * GET /api/assistant/chat
 * Retrieves the authenticated student's conversation history.
 */
export async function getChatHistory(req, res) {
  try {
    const history = await aiService.getChatHistory(req.dbUser.id)
    return res.status(200).json({ history })
  } catch (error) {
    console.error(`Get assistant chat history error (${error?.code || 'INTERNAL_ERROR'}).`)
    return sendServiceError(res, error, 'Failed to fetch history')
  }
}

/**
 * POST /api/assistant/chat
 * Sends a message to the AI service and returns its response.
 */
export async function sendChatMessage(req, res) {
  const startedAt = req.aiRequestStartedAt || Date.now()
  let statusCode = 500
  let code = 'INTERNAL_ERROR'
  let requestId
  let modelUsed
  try {
    const message = req.body?.message
    const bodyRequestId = req.body?.requestId

    if (typeof message !== 'string' || !message.trim()) {
      statusCode = 400
      code = 'MESSAGE_REQUIRED'
      return res.status(statusCode).json({ error: 'Message is required', code })
    }
    if (
      bodyRequestId !== undefined &&
      (typeof bodyRequestId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bodyRequestId))
    ) {
      statusCode = 400
      code = 'INVALID_REQUEST_ID'
      return res.status(statusCode).json({ error: 'A valid request ID is required', code })
    }

    requestId = bodyRequestId || randomUUID()
    const deadlineAt = startedAt + ASSISTANT_REQUEST_BUDGET_MS
    const result = await aiService.sendMessage(req.dbUser.id, message.trim(), requestId, deadlineAt)
    statusCode = 200
    code = 'SUCCESS'
    modelUsed = result.modelUsed
    return res.status(statusCode).json(result)
  } catch (error) {
    const result = serviceErrorResponse(error, 'Failed to process message')
    statusCode = result.statusCode
    code = result.body.code
    return res.status(statusCode).json(result.body)
  } finally {
    logger.info({
      event: 'assistant_chat_request_complete',
      requestId,
      durationMs: Date.now() - startedAt,
      statusCode,
      code,
      ...(modelUsed ? { model: modelUsed } : {}),
    }, 'Assistant chat request completed')
  }
}

/**
 * DELETE /api/assistant/chat
 * Clears the authenticated student's conversation history.
 */
export async function clearChatHistory(req, res) {
  try {
    await aiService.clearChat(req.dbUser.id)
    return res.status(200).json({
      success: true,
      message: 'Chat history cleared',
    })
  } catch (error) {
    console.error(`Clear assistant chat history error (${error?.code || 'INTERNAL_ERROR'}).`)
    return sendServiceError(res, error, 'Failed to clear chat')
  }
}
