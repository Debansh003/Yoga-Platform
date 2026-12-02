import QRCode from 'qrcode'
import { env } from '../../lib/env.js'

export function buildVerifyUrl(code, baseUrl = env.PUBLIC_APP_URL) {
  const cleanBase = String(baseUrl || 'http://localhost:5173').replace(/\/+$/, '')
  return `${cleanBase}/verify/${encodeURIComponent(String(code || '').trim().toUpperCase())}`
}

/**
 * Renders an authentic warm-ivory/dark-sage PNG QR buffer pointing to the public verification page.
 */
export async function generateVerificationQrPng({
  code,
  baseUrl = env.PUBLIC_APP_URL,
  darkColor = '#26362B',
  lightColor = '#FAF6EF',
  width = 256,
}) {
  const verifyUrl = buildVerifyUrl(code, baseUrl)
  const buffer = await QRCode.toBuffer(verifyUrl, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 1,
    width,
    color: {
      dark: darkColor,
      light: lightColor,
    },
  })
  return { buffer, verifyUrl }
}
