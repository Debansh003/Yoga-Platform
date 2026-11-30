import assert from 'node:assert/strict'
import test from 'node:test'
import { getMyStats } from './statsController.js'

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

test('overview stats use only the authenticated student’s recorded attendance', async () => {
  const localParts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]))
  const today = new Date(`${localParts.year}-${localParts.month}-${localParts.day}T12:00:00.000Z`)
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)
  let query
  const database = {
    attendance: {
      async findMany(args) {
        query = args
        return [
          { status: 'ATTENDED', minutesAttended: 45, session: { startsAt: yesterday, status: 'COMPLETED' }, booking: { status: 'COMPLETED' } },
          { status: 'LATE', minutesAttended: 0, session: { startsAt: today, status: 'COMPLETED' }, booking: { status: 'COMPLETED' } },
          { status: 'MISSED', minutesAttended: 55, session: { startsAt: today, status: 'COMPLETED' }, booking: { status: 'COMPLETED' } },
          { status: 'ATTENDED', minutesAttended: 90, session: { startsAt: today, status: 'COMPLETED' }, booking: { status: 'CANCELLED' } },
          { status: 'ATTENDED', minutesAttended: 90, session: { startsAt: today, status: 'CANCELLED' }, booking: { status: 'COMPLETED' } },
        ]
      },
    },
  }
  const response = createResponse()

  await getMyStats({
    dbUser: { id: 'student-current', timezone: 'Asia/Kolkata' },
    query: { userId: 'student-other' },
  }, response, database)

  assert.equal(response.statusCode, 200)
  assert.deepEqual(query.where, { userId: 'student-current' })
  assert.equal(response.body.totalClasses, 2)
  assert.equal(response.body.totalMinutes, 45)
  assert.equal(response.body.totalHours, 0.8)
  assert.equal(response.body.attendanceRate, 67)
  assert.equal(response.body.classesThisMonth, 1)
})

test('overview stats return honest empty values without fabricated progress', async () => {
  const response = createResponse()
  await getMyStats({ dbUser: { id: 'student-empty', timezone: 'Asia/Kolkata' } }, response, {
    attendance: { async findMany() { return [] } },
  })

  assert.equal(response.statusCode, 200)
  assert.equal(response.body.currentStreak, 0)
  assert.equal(response.body.longestStreak, 0)
  assert.equal(response.body.totalClasses, 0)
  assert.equal(response.body.totalMinutes, 0)
  assert.equal(response.body.totalHours, 0)
  assert.equal(response.body.attendanceRate, null)
  assert.equal(response.body.classesThisMonth, 0)
  assert.equal(response.body.monthChange, null)
})
