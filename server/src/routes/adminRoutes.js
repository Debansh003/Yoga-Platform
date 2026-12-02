import { Router } from 'express'
import { authenticateSupabaseUser } from '../middleware/auth.js'
import { requireRole } from '../middleware/requireRole.js'
import { verifyAdmin } from '../controllers/adminVerifyController.js'
import { bootstrapFirstAdmin } from '../controllers/adminSetupController.js'
import { getAdminCoupons, createAdminCoupon, updateAdminCoupon } from '../controllers/adminCouponsController.js'
import { getAdminWebhookHealth } from '../controllers/adminWebhookHealthController.js'
import { replayAdminWebhook } from '../controllers/adminWebhookReplayController.js'
import { getAdminMetricsOverview } from '../controllers/adminMetricsOverviewController.js'
import { refundAdminPayment } from '../controllers/adminPaymentRefundController.js'
import { getAdminPayments } from '../controllers/adminPaymentsController.js'
import { reconcileAdminPayments } from '../controllers/adminPaymentsReconcileController.js'
import { getAdminPlans, createAdminPlan, updateAdminPlan } from '../controllers/adminPlansController.js'
import { adjustUserCredits } from '../controllers/adminUserCreditsController.js'
import { updateAdminUserRole } from '../controllers/adminUserRoleController.js'
import { getAdminUsers, getAdminUser, updateAdminUserStatus } from '../controllers/adminUsersController.js'
import {
  grantAdminMembership,
  getAdminUserMemberships,
  revokeAdminMembership,
} from '../controllers/adminUserMembershipController.js'
import { getAdminAuditLogs } from '../controllers/adminAuditController.js'
import { getAdminClasses, createAdminClass, updateAdminClassStatus } from '../controllers/adminClassesController.js'
import { updateSessionMeetingLink } from '../controllers/sessionLiveController.js'
import {
  listInstructorApplications,
  getInstructorApplication,
  approveInstructorApplication,
  rejectInstructorApplication,
  suspendInstructor,
  reinstateInstructor,
} from '../controllers/adminInstructorApplicationsController.js'
import {
  backfillAdminMilestone,
  createAdminCertificateTemplate,
  createAdminMilestone,
  getAdminCertificateById,
  getAdminCertificates,
  getAdminCertificatesHealth,
  getAdminCertificateTemplates,
  getAdminMilestones,
  manualIssueAdminCertificate,
  previewAdminCertificateTemplate,
  regenerateAdminCertificate,
  reinstateAdminCertificate,
  resendAdminCertificateNotification,
  revokeAdminCertificate,
  updateAdminCertificateTemplate,
  updateAdminMilestone,
} from '../controllers/adminCertificatesController.js'

const router = Router()

// Identity verification and one-time first-admin bootstrap are authenticated,
// but cannot require ADMIN because they are used before an admin exists.
router.post('/verify', authenticateSupabaseUser, verifyAdmin)
router.post('/setup', authenticateSupabaseUser, bootstrapFirstAdmin)

router.use(authenticateSupabaseUser, requireRole('ADMIN'))
router.get('/me', (req, res) => {
  return res.status(200).json({
    admin: {
      id: req.dbUser.id,
      name: req.dbUser.name,
      email: req.dbUser.email,
      role: req.dbUser.role,
    },
  })
})
router.get('/coupons', getAdminCoupons)
router.post('/coupons', createAdminCoupon)
router.patch('/coupons/:id', updateAdminCoupon)
router.get('/health/webhooks', getAdminWebhookHealth)
router.post('/health/webhooks/:id/replay', replayAdminWebhook)
router.get('/metrics/overview', getAdminMetricsOverview)
router.post('/payments/:id/refund', refundAdminPayment)
router.post('/payments/reconcile', reconcileAdminPayments)
router.get('/payments', getAdminPayments)
router.get('/plans', getAdminPlans)
router.post('/plans', createAdminPlan)
router.patch('/plans/:id', updateAdminPlan)
router.post('/users/:id/credits', adjustUserCredits)
router.post('/users/role', updateAdminUserRole)
router.get('/users', getAdminUsers)
router.get('/users/:id', getAdminUser)
router.post('/users/:id/membership', grantAdminMembership)
router.get('/users/:id/memberships', getAdminUserMemberships)
router.post('/users/:id/memberships/:subscriptionId/revoke', revokeAdminMembership)
router.patch('/users/:id/status', updateAdminUserStatus)
router.get('/audit', getAdminAuditLogs)
router.get('/classes', getAdminClasses)
router.post('/classes', createAdminClass)
router.patch('/classes/:id/status', updateAdminClassStatus)
router.patch('/sessions/:id/meeting-link', updateSessionMeetingLink)
router.get('/instructor-applications', listInstructorApplications)
router.get('/instructor-applications/:id', getInstructorApplication)
router.post('/instructor-applications/:id/approve', approveInstructorApplication)
router.post('/instructor-applications/:id/reject', rejectInstructorApplication)
router.post('/instructors/:id/suspend', suspendInstructor)
router.post('/instructors/:id/reinstate', reinstateInstructor)

// Certificates, Milestones & Templates
router.get('/milestones', (req, res) => getAdminMilestones(req, res))
router.post('/milestones', (req, res) => createAdminMilestone(req, res))
router.patch('/milestones/:id', (req, res) => updateAdminMilestone(req, res))
router.post('/milestones/:id/backfill', (req, res) => backfillAdminMilestone(req, res))

router.get('/certificate-templates', (req, res) => getAdminCertificateTemplates(req, res))
router.post('/certificate-templates', (req, res) => createAdminCertificateTemplate(req, res))
router.patch('/certificate-templates/:id', (req, res) => updateAdminCertificateTemplate(req, res))
router.post('/certificate-templates/:id/preview', (req, res) => previewAdminCertificateTemplate(req, res))

router.get('/certificates/health', (req, res) => getAdminCertificatesHealth(req, res))
router.get('/certificates', (req, res) => getAdminCertificates(req, res))
router.post('/certificates/issue', (req, res) => manualIssueAdminCertificate(req, res))
router.get('/certificates/:id', (req, res) => getAdminCertificateById(req, res))
router.post('/certificates/:id/revoke', (req, res) => revokeAdminCertificate(req, res))
router.post('/certificates/:id/reinstate', (req, res) => reinstateAdminCertificate(req, res))
router.post('/certificates/:id/regenerate', (req, res) => regenerateAdminCertificate(req, res))
router.post('/certificates/:id/resend', (req, res) => resendAdminCertificateNotification(req, res))

export default router
