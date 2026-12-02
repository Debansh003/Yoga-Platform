
import { Suspense, lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'

import Home from '../pages/Home'
import Login from '../pages/Login'
import Signup from '../pages/Signup'
import AuthCallback from '../pages/AuthCallback'
import EmailVerified from '../pages/EmailVerified'
import Verify from '../pages/Verify'
import RoutePlaceholder from '../pages/RoutePlaceholder'
import StudentLayout from '../layouts/StudentLayout'
import InstructorLayout from '../layouts/InstructorLayout'
import AdminLayout from '../layouts/AdminLayout'
import OnboardingGuard from '../components/onboarding/OnboardingGuard'

const VerifyEmail = lazy(() => import('../pages/VerifyEmail'))
const Onboarding = lazy(() => import('../pages/Onboarding'))
const Welcome = lazy(() => import('../pages/Welcome'))

// Student pages
import Dashboard from '../pages/Dashboard'
import Schedule from '../pages/Schedule'
import Bookings from '../pages/Bookings'
import Membership from '../pages/Membership'
import Attendance from '../pages/Attendance'
import Certificates from '../pages/Certificates'
import Assistant from '../pages/Assistant'
import Journal from '../pages/Journal'
import Live from '../pages/Live'
import Poses from '../pages/Poses'
import Recordings from '../pages/Recordings'
import Settings from '../pages/Settings'
import InstructorApplication from '../pages/InstructorApplication'
import InstructorAccountStatus from '../pages/InstructorAccountStatus'

// Instructor pages
import {
  InstructorOverview,
  InstructorAttendance,
  InstructorAvailability,
  InstructorClasses,
  InstructorEarnings,
  InstructorLive,
  InstructorNotifications,
  InstructorProfile,
  InstructorRecordings,
  InstructorResources,
  InstructorReviews,
  InstructorSchedule,
  InstructorSettings,
  InstructorStudents,
} from '../pages/instructor'
import {
  AdminOverview,
  AdminUsers,
  AdminPlans,
  AdminCoupons,
  AdminPayments,
  AdminHealth,
  AdminClasses,
  AdminAudit,
  AdminCertificates,
  AdminLogin,
  AdminInstructorApplications,
} from '../pages/admin'



function AppRoutes() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<Home />} />
      <Route path="/home" element={<Navigate to="/" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/verify/:code" element={<Verify />} />

      {/* Authentication */}
      <Route path="/email-verified" element={<EmailVerified />} />
      <Route
        path="/auth/verified"
        element={<Navigate to="/email-verified" replace />}
      />
      <Route path="/auth/callback" element={<AuthCallback />} />

      {/* Post-signup onboarding routes (lazy-loaded) */}
      <Route
        path="/verify-email"
        element={
          <OnboardingGuard mode="verify-email">
            <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
              <VerifyEmail />
            </Suspense>
          </OnboardingGuard>
        }
      />
      <Route
        path="/onboarding"
        element={
          <OnboardingGuard mode="onboarding">
            <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
              <Onboarding />
            </Suspense>
          </OnboardingGuard>
        }
      />
      <Route
        path="/welcome"
        element={
          <OnboardingGuard mode="welcome">
            <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
              <Welcome />
            </Suspense>
          </OnboardingGuard>
        }
      />

      <Route
        path="/instructor/review"
        element={<InstructorAccountStatus status="PENDING" />}
      />
      <Route
        path="/instructor/rejected"
        element={<InstructorAccountStatus status="REJECTED" />}
      />
      <Route
        path="/instructor/suspended"
        element={<InstructorAccountStatus status="SUSPENDED" />}
      />

      {/* Student dashboard */}
      <Route path="/dashboard" element={<StudentLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="membership" element={<Membership />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="certificates" element={<Certificates />} />
        <Route path="assistant" element={<Assistant />} />
        <Route path="journal" element={<Journal />} />
        <Route path="live/:id" element={<Live />} />
        <Route path="poses" element={<Poses />} />
        <Route path="recordings" element={<Recordings />} />
        <Route path="settings" element={<Settings />} />
        <Route path="instructor-application" element={<InstructorApplication />} />
        <Route path="*" element={<RoutePlaceholder />} />
      </Route>

      {/* Instructor dashboard */}
      <Route path="/instructor" element={<InstructorLayout />}>
        <Route index element={<InstructorOverview />} />
        <Route path="attendance" element={<InstructorAttendance />} />
        <Route path="attendance/:sessionId" element={<InstructorAttendance />} />
        <Route path="availability" element={<InstructorAvailability />} />
        <Route path="classes" element={<InstructorClasses />} />
        <Route path="earnings" element={<InstructorEarnings />} />
        <Route path="live" element={<InstructorLive />} />
        <Route path="live/:id" element={<Live />} />
        <Route path="notifications" element={<InstructorNotifications />} />
        <Route path="profile" element={<InstructorProfile />} />
        <Route path="recordings" element={<InstructorRecordings />} />
        <Route path="resources" element={<InstructorResources />} />
        <Route path="reviews" element={<InstructorReviews />} />
        <Route path="schedule" element={<InstructorSchedule />} />
        <Route path="students" element={<InstructorStudents />} />
        <Route path="settings" element={<InstructorSettings />} />
        <Route path="*" element={<RoutePlaceholder />} />
      </Route>

      {/* Admin dashboard */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminOverview />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="plans" element={<AdminPlans />} />
        <Route path="coupons" element={<AdminCoupons />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="health" element={<AdminHealth />} />
        <Route path="classes" element={<AdminClasses />} />
        <Route path="certificates" element={<AdminCertificates />} />
        <Route path="audit" element={<AdminAudit />} />
        <Route path="instructor-applications" element={<AdminInstructorApplications />} />
        <Route path="*" element={<RoutePlaceholder />} />
      </Route>

      {/* Other pages */}
      <Route path="/unauthorized" element={<RoutePlaceholder />} />
      <Route path="*" element={<RoutePlaceholder />} />
    </Routes>
  )
}

export default AppRoutes
