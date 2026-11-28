import { paymentsReconciliationService } from '../services/paymentsReconciliationService.js'

/**
 * POST /api/admin/payments/reconcile
 * Express migration of src/app/api/admin/payments/reconcile/route.ts.
 * Protect this handler with authenticateSupabaseUser and requireRole('ADMIN').
 */
export async function reconcileAdminPayments(req, res) {
  try {
    const summary = await paymentsReconciliationService.reconcilePendingPayments(30)

    return res.status(200).json({
      success: true,
      summary,
    })
  } catch (error) {
    console.error('Admin payment reconciliation failed:', error)
    return res.status(500).json({
      success: false,
      error: 'Unable to reconcile pending payments.',
    })
  }
}
