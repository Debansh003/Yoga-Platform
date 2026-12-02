import { createClient } from '@supabase/supabase-js'
import prisma from '../config/prisma.js'
import { isConfiguredAdminEmail } from '../lib/rbac/roles.js'

let supabaseClient

function getSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key =
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY

  if (!url || !key) {
    const error = new Error(
      'Supabase server configuration is missing. Set SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY).',
    )
    error.statusCode = 500
    error.code = 'SUPABASE_NOT_CONFIGURED'
    throw error
  }

  if (!supabaseClient) {
    supabaseClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  }

  return supabaseClient
}

function readBearerToken(req) {
  const header = req.get('authorization') || ''
  const match = header.match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || null
}

function authError(message, statusCode = 401, code = 'AUTHENTICATION_REQUIRED') {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

/**
 * Resolve a verified Supabase identity to the existing Prisma user record
 * inside a transaction so concurrent first-time requests create/link once.
 */
async function resolveDatabaseUser(authUser) {
  if (!authUser?.id || !authUser?.email) {
    throw authError('A verified Supabase account with an email address is required.')
  }

  const email = authUser.email.trim().toLowerCase()
  const emailVerified = Boolean(authUser.email_confirmed_at)
  const configuredAdmin = emailVerified && isConfiguredAdminEmail(email)
  const name =
    authUser.user_metadata?.full_name ||
    authUser.user_metadata?.name ||
    email.split('@')[0] ||
    'ZenFlow Yogi'
  const image = authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null

  const existing = await prisma.user.findUnique({ where: { supabaseId: authUser.id } })
  if (existing) {
    if (existing.deletedAt) {
      throw authError('This account has been deactivated.', 403, 'ACCOUNT_DEACTIVATED')
    }
    const needsVerifySync = Boolean(
      emailVerified && authUser.email_confirmed_at && !existing.emailVerified,
    )
    const needsAdminPromotion = Boolean(configuredAdmin && existing.role !== 'ADMIN')
    if (!needsVerifySync && !needsAdminPromotion) {
      return existing
    }
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`auth_user:${email}`}, 0))`

    let dbUser = await tx.user.findFirst({
      where: {
        OR: [{ supabaseId: authUser.id }, { email }],
      },
    })

    if (dbUser) {
      if (dbUser.deletedAt) {
        throw authError('This account has been deactivated.', 403, 'ACCOUNT_DEACTIVATED')
      }
      if (dbUser.supabaseId && dbUser.supabaseId !== authUser.id) {
        throw authError(
          'This email is already linked to a different authentication account. Contact support.',
          409,
          'IDENTITY_LINK_CONFLICT',
        )
      }

      const data = {}
      if (!dbUser.supabaseId) {
        if (!emailVerified) {
          throw authError('Verify your email before linking this account.', 403, 'EMAIL_VERIFICATION_REQUIRED')
        }
        data.supabaseId = authUser.id
      }
      if (emailVerified && authUser.email_confirmed_at && !dbUser.emailVerified) {
        data.emailVerified = new Date(authUser.email_confirmed_at)
      }
      if (configuredAdmin && dbUser.role !== 'ADMIN') {
        data.role = 'ADMIN'
      }

      if (Object.keys(data).length) {
        dbUser = await tx.user.update({ where: { id: dbUser.id }, data })
      }
      return dbUser
    }

    return tx.user.upsert({
      where: { supabaseId: authUser.id },
      update: {
        ...(emailVerified && authUser.email_confirmed_at
          ? { emailVerified: new Date(authUser.email_confirmed_at) }
          : {}),
        ...(configuredAdmin ? { role: 'ADMIN' } : {}),
      },
      create: {
        supabaseId: authUser.id,
        email,
        name,
        role: configuredAdmin ? 'ADMIN' : 'STUDENT',
        emailVerified: emailVerified ? new Date(authUser.email_confirmed_at) : null,
        image,
      },
    })
  })
}

export async function authenticateSupabaseUser(req, res, next) {
  try {
    const token = readBearerToken(req)
    if (!token) return res.status(401).json({ error: 'Authentication required.' })

    const { data, error } = await getSupabaseClient().auth.getUser(token)
    if (error || !data?.user) return res.status(401).json({ error: 'Invalid or expired authentication token.' })

    req.authUser = data.user
    req.dbUser = await resolveDatabaseUser(data.user)
    return next()
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message, ...(error.code ? { code: error.code } : {}) })
    }
    return next(error)
  }
}

export async function optionalSupabaseUser(req, res, next) {
  try {
    const token = readBearerToken(req)
    if (!token) return next()
    const { data, error } = await getSupabaseClient().auth.getUser(token)
    if (!error && data?.user) {
      req.authUser = data.user
      req.dbUser = await resolveDatabaseUser(data.user)
    }
    return next()
  } catch {
    return next()
  }
}
