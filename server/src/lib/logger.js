import pino from 'pino'

export const REDACT_PATHS = [
  'password',
  '*.password',
  'secret',
  '*.secret',
  'signature',
  '*.signature',
  'token',
  '*.token',
  'card',
  '*.card',
  'upi',
  '*.upi',
  'cvv',
  '*.cvv',
  'injuries',
  '*.injuries',
  'limitations',
  '*.limitations',
  'otherText',
  '*.otherText',
  'answers',
  '*.answers',
  'pendingGiftCode',
  '*.pendingGiftCode',
  'payload.payment.entity.notes',
  'headers.authorization',
  'headers.cookie',
  "headers['x-razorpay-signature']",
  'req.headers.authorization',
  'req.headers.cookie',
  "req.headers['x-razorpay-signature']",
  'req.body.injuries',
  'req.body.limitations',
  'req.body.otherText',
  'req.body.answers',
  'req.body.giftCode',
  'req.body.dataBase64',
  'dataBase64',
  '*.dataBase64',
  'holderName',
  '*.holderName',
  'revokedReason',
  '*.revokedReason',
]

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: REDACT_PATHS,
    censor: '[REDACTED]',
  },
  transport: process.env.NODE_ENV === 'development'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          ignore: 'pid,hostname',
        },
      }
    : undefined,
})
