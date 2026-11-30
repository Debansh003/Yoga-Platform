import { Router } from 'express'
import { authenticateSupabaseUser } from '../middleware/auth.js'
import { requireApprovedInstructor, requireRole } from '../middleware/requireRole.js'
import { getInstructorOverview } from '../controllers/instructorOverviewController.js'
import { getInstructorClasses, createInstructorClass, updateInstructorClass, archiveInstructorClass } from '../controllers/instructorClassesController.js'
import { getInstructorDisputes, respondToInstructorDispute } from '../controllers/instructorDisputesController.js'
import { getInstructorEarnings } from '../controllers/instructorEarningsController.js'
import { updateInstructorPayoutDetails } from '../controllers/instructorPayoutDetailsController.js'
import { getInstructorSessions, createInstructorSession, getInstructorSessionDetail } from '../controllers/instructorSessionsController.js'
import { getInstructorSessionAttendance, overrideInstructorSessionAttendance } from '../controllers/instructorSessionAttendanceController.js'
import { cancelInstructorSession } from '../controllers/instructorSessionCancelController.js'
import { getInstructorStudents } from '../controllers/instructorStudentsController.js'
import { getStudentNotes, createStudentNote } from '../controllers/instructorStudentNotesController.js'
import { getInstructorProfile, updateInstructorProfile } from '../controllers/instructorProfileController.js'
import prisma from '../config/prisma.js'
import { getInstructorAvailability, createInstructorAvailability, deleteInstructorAvailability } from '../controllers/instructorAvailabilityController.js'
import {
  getInstructorSettings,
  updateInstructorSettings,
  getInstructorNotifications,
  markInstructorNotificationRead,
  markAllInstructorNotificationsRead,
  getInstructorReviews,
  getInstructorRecordings,
  getInstructorResources,
} from '../controllers/instructorPortalController.js'
import { getInstructorAttendance } from '../controllers/instructorSessionAttendanceController.js'
import {
  updateSessionMeetingLink,
  startInstructorSession,
  completeInstructorSession,
} from '../controllers/sessionLiveController.js'

const router = Router()
router.use(authenticateSupabaseUser)

router.get('/me', async (req, res) => {
  if (req.dbUser.role === 'ADMIN') {
    return res.status(200).json({
      instructor: {
        id: req.dbUser.id,
        name: req.dbUser.name,
        email: req.dbUser.email,
        timezone: req.dbUser.timezone,
        role: req.dbUser.role,
      },
    })
  }

  const profile = await prisma.instructorProfile.findUnique({
    where: { userId: req.dbUser.id },
  })

  if (req.dbUser.role === 'STUDENT') {
    if (!profile) {
      return res.status(403).json({
        error: 'No instructor application has been submitted.',
        code: 'INSTRUCTOR_APPLICATION_REQUIRED',
      })
    }
    if (profile.approvalStatus === 'PENDING') {
      return res.status(403).json({
        error: 'Your instructor application is pending approval.',
        code: 'INSTRUCTOR_PENDING',
      })
    }
    if (profile.approvalStatus === 'REJECTED') {
      return res.status(403).json({
        error: 'Your instructor application was rejected.',
        code: 'INSTRUCTOR_REJECTED',
      })
    }
    if (profile.approvalStatus === 'SUSPENDED') {
      return res.status(403).json({
        error: 'Your instructor account is suspended.',
        code: 'INSTRUCTOR_SUSPENDED',
      })
    }
  }

  if (!profile) {
    return res.status(403).json({
      error: 'Instructor application is required.',
      code: 'INSTRUCTOR_APPLICATION_REQUIRED',
    })
  }

  if (profile.approvalStatus === 'PENDING') {
    return res.status(403).json({
      error: 'Your instructor application is pending approval.',
      code: 'INSTRUCTOR_PENDING',
    })
  }

  if (profile.approvalStatus === 'REJECTED') {
    return res.status(403).json({
      error: 'Your instructor application was rejected.',
      code: 'INSTRUCTOR_REJECTED',
    })
  }

  if (profile.approvalStatus === 'SUSPENDED') {
    return res.status(403).json({
      error: 'Your instructor account is suspended.',
      code: 'INSTRUCTOR_SUSPENDED',
    })
  }

  if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
    return res.status(403).json({
      error: 'Your instructor account is inactive or not approved.',
      code: 'INSTRUCTOR_SUSPENDED',
    })
  }

  return res.status(200).json({
    instructor: {
      id: profile.id,
      name: req.dbUser.name,
      email: req.dbUser.email,
      timezone: profile.timezone || req.dbUser.timezone,
      role: req.dbUser.role,
      approvalStatus: profile.approvalStatus,
    },
  })
})

router.use(requireRole('INSTRUCTOR'), requireApprovedInstructor)

router.get('/overview', getInstructorOverview)
router.get('/profile', getInstructorProfile)
router.patch('/profile', updateInstructorProfile)
router.get('/classes', getInstructorClasses)
router.post('/classes', createInstructorClass)
router.patch('/classes/:id', updateInstructorClass)
router.delete('/classes/:id', archiveInstructorClass)
router.get('/disputes', getInstructorDisputes)
router.post('/disputes/:id/respond', respondToInstructorDispute)
router.get('/earnings', getInstructorEarnings)
router.put('/payout-details', updateInstructorPayoutDetails)
router.get('/sessions', getInstructorSessions)
router.post('/sessions', createInstructorSession)
router.get('/sessions/:id', getInstructorSessionDetail)
router.patch('/sessions/:id/meeting-link', (req, res) => updateSessionMeetingLink(req, res))
router.post('/sessions/:id/start', (req, res) => startInstructorSession(req, res))
router.post('/sessions/:id/complete', (req, res) => completeInstructorSession(req, res))
router.get('/attendance', getInstructorAttendance)
router.get('/sessions/:id/attendance', getInstructorSessionAttendance)
router.patch('/sessions/:id/attendance', overrideInstructorSessionAttendance)
router.post('/sessions/:id/cancel', cancelInstructorSession)
router.get('/availability', getInstructorAvailability)
router.post('/availability', createInstructorAvailability)
router.delete('/availability/:id', deleteInstructorAvailability)
router.get('/students', getInstructorStudents)
router.get('/students/:id/notes', getStudentNotes)
router.post('/students/:id/notes', createStudentNote)
router.get('/settings', getInstructorSettings)
router.patch('/settings', updateInstructorSettings)
router.get('/notifications', getInstructorNotifications)
router.patch('/notifications/read-all', markAllInstructorNotificationsRead)
router.patch('/notifications/:id/read', markInstructorNotificationRead)
router.get('/reviews', getInstructorReviews)
router.get('/recordings', getInstructorRecordings)
router.get('/resources', getInstructorResources)

export default router
