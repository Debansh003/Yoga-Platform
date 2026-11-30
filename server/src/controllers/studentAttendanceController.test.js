import assert from 'node:assert/strict'
import test from 'node:test'
import { getAttendanceHeatmap } from './attendanceHeatmapController.js'
import { getMyAttendance } from './studentAttendanceController.js'

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

const range = {
  start: '2026-11-01T18:30:00.000Z',
  end: '2026-12-01T18:30:00.000Z',
}

test('student attendance uses the authenticated user and selected session-date range', async () => {
  let query
  const database = {
    attendance: {
      async findMany(args) {
        query = args
        return [{
          id: 'attendance-1',
          status: 'LATE',
          minutesAttended: 0,
          session: {
            startsAt: new Date('2026-11-30T04:30:00.000Z'),
            class: { title: 'Morning Flow', style: 'VINYASA', instructor: { user: { name: 'Instructor' } } },
          },
        }]
      },
    },
  }
  const response = createResponse()

  await getMyAttendance({
    dbUser: { id: 'signed-in-student' },
    query: { ...range, userId: 'some-other-student' },
  }, response, database)

  assert.equal(response.statusCode, 200)
  assert.equal(query.where.userId, 'signed-in-student')
  assert.deepEqual(query.where.session.startsAt, {
    gte: new Date(range.start),
    lt: new Date(range.end),
  })
  assert.deepEqual(response.body.records, [{
    id: 'attendance-1',
    date: '2026-11-30T04:30:00.000Z',
    classTitle: 'Morning Flow',
    instructorName: 'Instructor',
    style: 'VINYASA',
    minutes: 0,
    status: 'LATE',
  }])
  assert.equal(JSON.stringify(query.select).includes('meeting'), false)
})

test('student attendance rejects invalid date ranges before querying', async () => {
  let queried = false
  const response = createResponse()
  await getMyAttendance({ dbUser: { id: 'student-1' }, query: { start: 'bad', end: range.end } }, response, {
    attendance: { async findMany() { queried = true; return [] } },
  })
  assert.equal(response.statusCode, 400)
  assert.equal(queried, false)
})

test('heatmap groups attended and late records by session date using recorded minutes only', async () => {
  let query
  const database = {
    attendance: {
      async findMany(args) {
        query = args
        return [
          { minutesAttended: 0, session: { startsAt: new Date('2026-11-30T04:30:00.000Z'), class: { title: 'Morning Flow' } } },
          { minutesAttended: 25, session: { startsAt: new Date('2026-11-30T06:30:00.000Z'), class: { title: 'Evening Calm' } } },
        ]
      },
    },
  }
  const response = createResponse()

  await getAttendanceHeatmap({ dbUser: { id: 'signed-in-student', timezone: 'Asia/Kolkata' }, query: range }, response, database)

  assert.equal(response.statusCode, 200)
  assert.equal(query.where.userId, 'signed-in-student')
  assert.deepEqual(query.where.status, { in: ['ATTENDED', 'LATE'] })
  assert.deepEqual(response.body.days, {
    '2026-11-30': { count: 2, minutes: 25, classes: ['Morning Flow', 'Evening Calm'] },
  })
  assert.equal(response.body.totalClassesInPeriod, 2)
})
