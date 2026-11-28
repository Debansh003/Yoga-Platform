import { timingSafeEqual } from 'node:crypto';
import prisma from '../config/prisma.js';

/**
 * One-time first-admin bootstrap.
 * Requires authenticateSupabaseUser before this handler and a separately
 * provisioned ADMIN_BOOTSTRAP_TOKEN in the server environment.
 * The caller must already have a verified Supabase identity.
 */
export async function bootstrapFirstAdmin(req, res) {
  try {
    const expectedToken = process.env.ADMIN_BOOTSTRAP_TOKEN;
    const suppliedToken = req.get('x-admin-bootstrap-token');
    const authUser = req.authUser;
    const supabaseId = authUser?.id;
    const email = authUser?.email?.trim().toLowerCase();

    if (!expectedToken || !suppliedToken) {
      return res.status(403).json({ error: 'Admin bootstrap is not configured or authorized' });
    }

    const expected = Buffer.from(expectedToken);
    const supplied = Buffer.from(suppliedToken);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      return res.status(403).json({ error: 'Invalid bootstrap token' });
    }

    if (!supabaseId || !email || authUser?.email_confirmed_at == null) {
      return res.status(401).json({ error: 'A verified Supabase account is required' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const adminCount = await tx.user.count({ where: { role: 'ADMIN', deletedAt: null } });
      if (adminCount > 0) {
        const error = new Error('An administrator is already configured');
        error.status = 409;
        throw error;
      }

      const existingBySupabaseId = await tx.user.findUnique({ where: { supabaseId } });
      const existingByEmail = await tx.user.findUnique({ where: { email } });
      if (existingBySupabaseId && existingByEmail && existingBySupabaseId.id !== existingByEmail.id) {
        const error = new Error('Supabase identity and email belong to different database users');
        error.status = 409;
        throw error;
      }

      const existing = existingBySupabaseId ?? existingByEmail;
      const user = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: {
              supabaseId,
              email,
              name: authUser.user_metadata?.full_name || authUser.user_metadata?.name || existing.name,
              role: 'ADMIN',
              emailVerified: new Date(),
            },
            select: { id: true, email: true, name: true, role: true },
          })
        : await tx.user.create({
            data: {
              supabaseId,
              email,
              name: authUser.user_metadata?.full_name || authUser.user_metadata?.name || email.split('@')[0],
              role: 'ADMIN',
              emailVerified: new Date(),
            },
            select: { id: true, email: true, name: true, role: true },
          });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: 'admin.bootstrap',
          entity: 'User',
          entityId: user.id,
          metadata: { email: user.email, role: user.role, timestamp: new Date().toISOString() },
        },
      });
      return user;
    }, { isolationLevel: 'Serializable' });

    return res.status(200).json({
      success: true,
      message: 'First administrator configured successfully.',
      user: result,
    });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    if (error.code === 'P2002' || error.code === 'P2034') {
      return res.status(409).json({ error: 'Admin bootstrap conflicted with another account or request' });
    }
    console.error('Admin bootstrap failed:', error);
    return res.status(500).json({ error: 'Failed to configure the first administrator' });
  }
}
