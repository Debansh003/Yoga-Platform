/**
 * POST /api/admin/verify
 * The authentication middleware resolves the verified Supabase identity and
 * applies the original configured-admin email allow-list (with verified-email
 * protection). This handler reports that resolved role and never trusts
 * client-supplied email or user IDs.
 */
export async function verifyAdmin(req, res) {
  const role = req.dbUser?.role || 'STUDENT'
  return res.status(200).json({ isAdmin: role === 'ADMIN', role })
}
