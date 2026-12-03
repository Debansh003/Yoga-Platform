import aiService from '../services/aiService.js'
import { logger } from '../lib/logger.js'

function sendServiceError(res, error, fallbackMessage) {
  const statusCode = Number.isInteger(error?.statusCode)
    ? error.statusCode
    : 500

  return res.status(statusCode).json({
    error: error?.message || fallbackMessage,
    code: error?.code || 'INTERNAL_ERROR',
  })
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
  const startedAt = Date.now()
  let statusCode = 500
  let code = 'INTERNAL_ERROR'
  let modelUsed
  try {
    const message = req.body?.message
    const requestId = req.body?.requestId

    if (typeof message !== 'string' || !message.trim()) {
      statusCode = 400
      code = 'MESSAGE_REQUIRED'
      return res.status(statusCode).json({ error: 'Message is required', code })
    }
    if (
      requestId !== undefined &&
      (typeof requestId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId))
    ) {
      statusCode = 400
      code = 'INVALID_REQUEST_ID'
      return res.status(statusCode).json({ error: 'A valid request ID is required', code })
    }

    const result = await aiService.sendMessage(req.dbUser.id, message.trim(), requestId)
    statusCode = 200
    code = 'SUCCESS'
    modelUsed = result.modelUsed
    return res.status(statusCode).json(result)
  } catch (error) {
    statusCode = Number.isInteger(error?.statusCode) ? error.statusCode : 500
    code = error?.code || 'INTERNAL_ERROR'
    return sendServiceError(res, error, 'Failed to process message')
  } finally {
    logger.info({
      event: 'assistant_chat_request_complete',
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
