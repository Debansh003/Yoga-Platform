import { Router } from 'express'
import { authenticateSupabaseUser } from '../middleware/auth.js'
import { getMe, updateMe } from '../controllers/meController.js'
import { getAttendanceHeatmap } from '../controllers/attendanceHeatmapController.js'
import { getMyAttendance } from '../controllers/studentAttendanceController.js'
import { getMyBadges } from '../controllers/badgesController.js'
import { getMyBookings } from '../controllers/bookingController.js'
import {
  downloadMyCertificate,
  getMyCertificateById,
  getMyCertificates,
} from '../controllers/studentCertificatesController.js'
import { getMyMilestones } from '../controllers/milestonesController.js'
import { getMyStats } from '../controllers/statsController.js'
import { getMySubscription } from '../controllers/subscriptionController.js'
import { getMyNotifications, markAllNotificationsRead, markNotificationRead } from '../controllers/notificationsController.js'
import { getMyPayments } from '../controllers/paymentsController.js'
import { cancelBooking } from '../controllers/bookingCancelController.js'
import { bookSession } from '../controllers/sessionBookingController.js'
import { getStudentMeetingLink } from '../controllers/sessionLiveController.js'
import { createCheckout, verifyCheckoutPayment, markCheckoutFailed } from '../controllers/checkoutController.js'
import { validateCouponCode } from '../controllers/couponsController.js'
import { getJournalEntries, createJournalEntry, deleteJournalEntry } from '../controllers/journalController.js'
import { getChatHistory, sendChatMessage, clearChatHistory } from '../controllers/assistantChatController.js'
import { requireRole } from '../middleware/requireRole.js'
import {
  getMyInstructorApplication,
  submitInstructorApplication,
  updateRejectedInstructorApplication,
} from '../controllers/instructorApplicationController.js'
import {
  capturePendingCodes,
  completeOnboarding,
  deleteMyLimitations,
  dismissChecklist,
  dismissWelcome,
  getMyOnboarding,
  getOnboardingConfig,
  requestVerificationResend,
  restartOnboarding,
  saveOnboardingStep,
  submitOnboarding,
  skipOnboarding,
} from '../controllers/onboardingController.js'
import { getMyUserState } from '../controllers/userStateController.js'
import { exportMyData } from '../controllers/exportController.js'
import { getRecommendations } from '../controllers/recommendationsController.js'

const router = Router()

router.use('/assistant/chat', (req, _res, next) => {
  req.aiRequestStartedAt = Date.now()
  next()
})

// Role-neutral identity endpoints must be registered without the STUDENT guard.
router.get('/me', authenticateSupabaseUser, getMe)
router.get('/me/dashboard', authenticateSupabaseUser, getMe)
router.get('/me/state', authenticateSupabaseUser, getMyUserState)
router.get('/onboarding/config', authenticateSupabaseUser, getOnboardingConfig)
router.post('/me/verification/resend', authenticateSupabaseUser, requestVerificationResend)

router.use(authenticateSupabaseUser, requireRole('STUDENT'))
router.get('/me/onboarding', getMyOnboarding)
router.patch('/me/onboarding/steps/:step', saveOnboardingStep)
router.post('/me/onboarding/submit', submitOnboarding)
router.post('/me/onboarding/complete', completeOnboarding)
router.post('/me/onboarding/skip', skipOnboarding)
router.post('/me/onboarding/restart', restartOnboarding)
router.post('/me/onboarding/checklist/dismiss', dismissChecklist)
router.post('/me/onboarding/welcome/dismiss', dismissWelcome)
router.post('/me/onboarding/codes', capturePendingCodes)
router.delete('/me/onboarding/limitations', deleteMyLimitations)
router.get('/me/export', exportMyData)
router.get('/recommendations', getRecommendations)
router.get('/instructor-applications/me', getMyInstructorApplication)
router.post('/instructor-applications', submitInstructorApplication)
router.patch('/instructor-applications/me', updateRejectedInstructorApplication)

router.patch('/me', updateMe)
router.get('/me/attendance', (req, res) => getMyAttendance(req, res))
router.get('/me/attendance/heatmap', (req, res) => getAttendanceHeatmap(req, res))
router.get('/me/badges', getMyBadges)
router.get('/me/bookings', getMyBookings)
router.get('/me/certificates', (req, res) => getMyCertificates(req, res))
router.get('/me/certificates/:id', (req, res) => getMyCertificateById(req, res))
router.get('/me/certificates/:id/download', (req, res) => downloadMyCertificate(req, res))
router.get('/me/milestones', (req, res) => getMyMilestones(req, res))
router.get('/me/stats', (req, res) => getMyStats(req, res))
router.get('/me/subscription', (req, res) => getMySubscription(req, res))

router.get('/notifications', getMyNotifications)
router.post('/notifications/read-all', markAllNotificationsRead)
router.patch('/notifications/:id/read', markNotificationRead)
router.get('/payments', getMyPayments)

router.post('/sessions/:id/book', (req, res) => bookSession(req, res))
router.post('/sessions/:id/join', (req, res) => getStudentMeetingLink(req, res))
router.delete('/bookings/:id', cancelBooking)

router.post('/checkout', createCheckout)
router.post('/checkout/verify', verifyCheckoutPayment)
router.post('/checkout/fail', markCheckoutFailed)
router.post('/coupons/validate', validateCouponCode)

router.get('/journal', getJournalEntries)
router.post('/journal', createJournalEntry)
router.delete('/journal/:id', deleteJournalEntry)
router.get('/assistant/chat', getChatHistory)
router.post('/assistant/chat', sendChatMessage)
router.delete('/assistant/chat', clearChatHistory)

export default router
