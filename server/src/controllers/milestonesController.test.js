import assert from 'node:assert/strict'
import test from 'node:test'
import { getMyMilestones } from './milestonesController.js'

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

test('milestone progress starts at the real attendance count', async () => {
  let attendanceQuery
  const database = {
    attendance: { async count(query) { attendanceQuery = query; return 0 } },
    milestone: { async findMany() { return [{ id: 'milestone-1', name: 'First class', threshold: 1 }] } },
    certificate: { async findMany() { return [] } },
  }
  const response = createResponse()

  await getMyMilestones({ dbUser: { id: 'student-current' } }, response, database)

  assert.equal(attendanceQuery.where.userId, 'student-current')
  assert.deepEqual(attendanceQuery.where.status, { in: ['ATTENDED', 'LATE'] })
  assert.deepEqual(response.body.nextMilestone, {
    name: 'First class',
    current: 0,
    target: 1,
    progressPercent: 0,
  })
})

test('milestones return an empty state when no milestones exist', async () => {
  const response = createResponse()
  await getMyMilestones({ dbUser: { id: 'student-empty' } }, response, {
    attendance: { async count() { return 0 } },
    milestone: { async findMany() { return [] } },
    certificate: { async findMany() { return [] } },
  })

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.nextMilestone, null)
  assert.deepEqual(response.body.allMilestones, [])
})

test('milestones compute TOTAL_HOURS and STREAK_DAYS alongside CLASS_COUNT', async () => {
  const response = createResponse()
  const now = new Date()
  await getMyMilestones({ dbUser: { id: 'student-metrics', timezone: 'Asia/Kolkata' } }, response, {
    attendance: {
      async findMany() {
        return [
          {
            id: 'a1',
            sessionId: 's1',
            status: 'ATTENDED',
            minutesAttended: 120,
            booking: { status: 'COMPLETED' },
            session: { startsAt: now, status: 'COMPLETED' },
          },
          {
            id: 'a2',
            sessionId: 's2',
            status: 'LATE',
            minutesAttended: 60,
            booking: { status: 'BOOKED' },
            session: { startsAt: new Date(now.getTime() - 86_400_000), status: 'COMPLETED' },
          },
        ]
      },
    },
    milestone: {
      async findMany() {
        return [
          { id: 'm1', key: 'classes_10', name: '10-Class Foundation', type: 'CLASS_COUNT', threshold: 10 },
          { id: 'm2', key: 'hours_100', name: '100 Hours', type: 'TOTAL_HOURS', threshold: 100 },
          { id: 'm3', key: 'streak_30', name: '30-Day Streak', type: 'STREAK_DAYS', threshold: 30 },
        ]
      },
    },
    certificate: { async findMany() { return [] } },
  })

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.metrics.classes, 2)
  assert.equal(response.body.metrics.completedHours, 3)
  assert.equal(response.body.metrics.currentStreak, 2)
  assert.equal(response.body.nextMilestone.key, 'classes_10')
  assert.equal(response.body.nextMilestone.unit, 'classes')
})
