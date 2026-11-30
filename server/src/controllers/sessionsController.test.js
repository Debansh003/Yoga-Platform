import assert from 'node:assert/strict'
import test from 'node:test'
import { getSessionDetail } from './sessionsController.js'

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

function createDatabase(booking) {
  return {
    classSession: {
      findUnique: async () => ({
        id: 'session-1',
        startsAt: new Date('2026-12-01T10:00:00.000Z'),
        endsAt: new Date('2026-12-01T11:00:00.000Z'),
        status: 'SCHEDULED',
        capacity: 10,
        bookedCount: 1,
        class: {
          title: 'Morning yoga',
          description: null,
          instructor: {
            userId: 'instructor-1',
            user: { name: 'Instructor', image: null },
          },
        },
      }),
    },
    booking: { findFirst: async () => booking },
  }
}

test('a student with a class booking can access the live session details', async () => {
  const response = createResponse()

  await getSessionDetail(
    { dbUser: { id: 'student-1', role: 'STUDENT' }, params: { id: 'session-1' } },
    response,
    createDatabase({ id: 'booking-1' })
  )

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.session.id, 'session-1')
  assert.equal(response.body.session.title, 'Morning yoga')
})

test('a student without a class booking cannot access the live session details', async () => {
  const response = createResponse()

  await getSessionDetail(
    { dbUser: { id: 'student-1', role: 'STUDENT' }, params: { id: 'session-1' } },
    response,
    createDatabase(null)
  )

  assert.equal(response.statusCode, 403)
  assert.match(response.body.error, /not authorized/)
})
