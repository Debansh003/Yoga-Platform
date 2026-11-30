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
