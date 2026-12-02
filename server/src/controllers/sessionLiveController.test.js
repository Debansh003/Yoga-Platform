import assert from 'node:assert/strict'
import test from 'node:test'
import {
  updateSessionMeetingLink,
  startInstructorSession,
  completeInstructorSession,
  getStudentMeetingLink,
} from './sessionLiveController.js'

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

function instructorDatabase(session, overrides = {}) {
  const database = {
    instructorProfile: {
      findUnique: async () => ({ id: 'instructor-1', approvalStatus: 'APPROVED', isActive: true }),
    },
    classSession: {
      findFirst: async () => session,
      updateMany: async () => ({ count: 1 }),
      ...overrides.classSession,
    },
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (key !== 'classSession') database[key] = value
  }
  return database
}

test('assigned instructor can save a secure external meeting link before the session', async () => {
  let savedUrl
  const database = instructorDatabase(
    { id: 'session-1', status: 'SCHEDULED' },
    { classSession: { updateMany: async ({ data }) => { savedUrl = data.videoRoomUrl; return { count: 1 } } } }
  )
  const response = createResponse()

  await updateSessionMeetingLink(
    { dbUser: { id: 'instructor-user', role: 'INSTRUCTOR' }, params: { id: 'session-1' }, body: { meetingUrl: 'https://meet.google.com/abc-defg-hij' } },
    response,
    database
  )

  assert.equal(response.statusCode, 200)
  assert.equal(savedUrl, 'https://meet.google.com/abc-defg-hij')
})

test('meeting link update rejects insecure URLs and non-assigned instructors', async () => {
  const session = { id: 'session-1', status: 'SCHEDULED' }
  const insecureResponse = createResponse()
  await updateSessionMeetingLink(
    { dbUser: { id: 'instructor-user', role: 'INSTRUCTOR' }, params: { id: 'session-1' }, body: { meetingUrl: 'http://meet.example.com/room' } },
    insecureResponse,
    instructorDatabase(session)
  )
  assert.equal(insecureResponse.statusCode, 400)

  const unauthorizedResponse = createResponse()
  const database = instructorDatabase(null)
  await updateSessionMeetingLink(
    { dbUser: { id: 'other-instructor', role: 'INSTRUCTOR' }, params: { id: 'session-1' }, body: { meetingUrl: 'https://zoom.us/j/123' } },
    unauthorizedResponse,
    database
  )
  assert.equal(unauthorizedResponse.statusCode, 404)
})

test('meeting link update rejects sessions that are no longer scheduled', async () => {
  const response = createResponse()

  await updateSessionMeetingLink(
    { dbUser: { id: 'instructor-user', role: 'INSTRUCTOR' }, params: { id: 'session-1' }, body: { meetingUrl: 'https://meet.google.com/abc-defg-hij' } },
    response,
    instructorDatabase({ id: 'session-1', status: 'COMPLETED' })
  )

  assert.equal(response.statusCode, 409)
  assert.match(response.body.error, /only be changed before a session starts/)
})

test('admin can update a meeting link through the admin route controller', async () => {
  let savedUrl
  const database = {
    classSession: {
      findUnique: async () => ({ id: 'session-1', status: 'SCHEDULED' }),
      updateMany: async ({ data }) => { savedUrl = data.videoRoomUrl; return { count: 1 } },
    },
  }
  const response = createResponse()

  await updateSessionMeetingLink(
    { dbUser: { id: 'admin-1', role: 'ADMIN' }, params: { id: 'session-1' }, body: { meetingUrl: 'https://zoom.us/j/123' } },
    response,
    database
  )

  assert.equal(response.statusCode, 200)
  assert.equal(savedUrl, 'https://zoom.us/j/123')
})

test('instructor can start a configured session only during its scheduled window', async () => {
  const now = new Date()
  let updatedStatus
  const database = instructorDatabase({
    id: 'session-1',
    status: 'SCHEDULED',
    startsAt: new Date(now.getTime() - 60_000),
    endsAt: new Date(now.getTime() + 60 * 60_000),
    videoRoomUrl: 'https://meet.google.com/abc-defg-hij',
  }, {
    classSession: { updateMany: async ({ data }) => { updatedStatus = data.status; return { count: 1 } } },
  })
  const response = createResponse()

  await startInstructorSession(
    { dbUser: { id: 'instructor-user', role: 'INSTRUCTOR' }, params: { id: 'session-1' } },
    response,
    database
  )

  assert.equal(response.statusCode, 200)
  assert.equal(updatedStatus, 'LIVE')
})

test('instructor can complete only a live session', async () => {
  let updatedStatus
  const database = instructorDatabase({ id: 'session-1', status: 'LIVE' }, {
    classSession: { updateMany: async ({ data }) => { updatedStatus = data.status; return { count: 1 } } },
  })
  const response = createResponse()

  await completeInstructorSession(
    { dbUser: { id: 'instructor-user', role: 'INSTRUCTOR' }, params: { id: 'session-1' } },
    response,
    database
  )

  assert.equal(response.statusCode, 200)
  assert.equal(updatedStatus, 'COMPLETED')
})

test('completeInstructorSession evaluates certificate milestones for attended students inside transaction', async () => {
  const evaluatedUsers = []
  const database = instructorDatabase(
    { id: 'session-1', status: 'LIVE' },
    {
      $transaction: async (fn) => fn(database),
      classSession: { updateMany: async () => ({ count: 1 }) },
      attendance: {
        findMany: async () => [{ userId: 'stu-1' }, { userId: 'stu-2' }],
      },
    },
  )
  const response = createResponse()

  await completeInstructorSession(
    { dbUser: { id: 'instructor-user', role: 'INSTRUCTOR' }, params: { id: 'session-1' } },
    response,
    database,
    {
      evaluateMilestones: async (_tx, userId, opts) => {
        evaluatedUsers.push({ userId, opts })
        return { issued: [] }
      },
    },
  )

  assert.equal(response.statusCode, 200)
  assert.deepEqual(evaluatedUsers, [
    { userId: 'stu-1', opts: { actorId: 'instructor-user', reason: 'session_completed' } },
    { userId: 'stu-2', opts: { actorId: 'instructor-user', reason: 'session_completed' } },
  ])
})

test('a completed session cannot be started again', async () => {
  const response = createResponse()

  await startInstructorSession(
    { dbUser: { id: 'instructor-user', role: 'INSTRUCTOR' }, params: { id: 'session-1' } },
    response,
    instructorDatabase({
      id: 'session-1',
      status: 'COMPLETED',
      videoRoomUrl: 'https://meet.google.com/abc-defg-hij',
      startsAt: new Date(Date.now() - 60_000),
      endsAt: new Date(Date.now() + 60 * 60_000),
    })
  )

  assert.equal(response.statusCode, 409)
  assert.match(response.body.error, /Only scheduled sessions can be started/)
})

function joinDatabase(booking) {
  return { booking: { findFirst: async () => booking } }
}

test('booked student with active membership receives the meeting link only while live', async () => {
  const now = new Date()
  const booking = {
    session: {
      status: 'LIVE',
      startsAt: new Date(now.getTime() - 60_000),
      endsAt: new Date(now.getTime() + 60 * 60_000),
      videoRoomUrl: 'https://meet.google.com/abc-defg-hij',
    },
    subscription: { status: 'ACTIVE', currentPeriodEnd: new Date(now.getTime() + 24 * 60 * 60_000) },
  }
  const response = createResponse()

  await getStudentMeetingLink(
    { dbUser: { id: 'student-1' }, params: { id: 'session-1' } },
    response,
    joinDatabase(booking)
  )

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.meetingUrl, booking.session.videoRoomUrl)
})

test('students without a valid booking or active membership do not receive the meeting link', async () => {
  const noBookingResponse = createResponse()
  await getStudentMeetingLink(
    { dbUser: { id: 'student-1' }, params: { id: 'session-1' } },
    noBookingResponse,
    joinDatabase(null)
  )
  assert.equal(noBookingResponse.statusCode, 403)
  assert.equal(noBookingResponse.body.meetingUrl, undefined)

  const now = new Date()
  const expiredMembershipResponse = createResponse()
  await getStudentMeetingLink(
    { dbUser: { id: 'student-1' }, params: { id: 'session-1' } },
    expiredMembershipResponse,
    joinDatabase({
      session: {
        status: 'LIVE',
        startsAt: new Date(now.getTime() - 60_000),
        endsAt: new Date(now.getTime() + 60 * 60_000),
        videoRoomUrl: 'https://meet.google.com/abc-defg-hij',
      },
      subscription: { status: 'ACTIVE', currentPeriodEnd: new Date(now.getTime() - 60_000) },
    })
  )
  assert.equal(expiredMembershipResponse.statusCode, 403)
  assert.equal(expiredMembershipResponse.body.meetingUrl, undefined)
})

test('students cannot receive the meeting link for sessions outside the live state or time window', async () => {
  const now = new Date()
  const response = createResponse()

  await getStudentMeetingLink(
    { dbUser: { id: 'student-1' }, params: { id: 'session-1' } },
    response,
    joinDatabase({
      session: {
        status: 'COMPLETED',
        startsAt: new Date(now.getTime() - 60 * 60_000),
        endsAt: new Date(now.getTime() - 1_000),
        videoRoomUrl: 'https://meet.google.com/abc-defg-hij',
      },
      subscription: { status: 'ACTIVE', currentPeriodEnd: new Date(now.getTime() + 24 * 60 * 60_000) },
    })
  )

  assert.equal(response.statusCode, 409)
  assert.equal(response.body.meetingUrl, undefined)
})
