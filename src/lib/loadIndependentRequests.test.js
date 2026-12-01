import assert from 'node:assert/strict'
import test from 'node:test'
import { loadIndependentRequests } from './loadIndependentRequests.js'

test('independent requests preserve valid responses when another request fails', async () => {
  const [history, heatmap] = await loadIndependentRequests([
    async () => ({ records: [{ id: 'attendance-1' }] }),
    async () => { throw new Error('Heatmap service unavailable') },
  ])

  assert.equal(history.status, 'fulfilled')
  assert.deepEqual(history.value.records, [{ id: 'attendance-1' }])
  assert.equal(heatmap.status, 'rejected')
  assert.match(heatmap.reason.message, /Heatmap service unavailable/)
})

test('independent requests retain successful empty responses', async () => {
  const [history, heatmap] = await loadIndependentRequests([
    async () => ({ records: [] }),
    async () => ({ days: {} }),
  ])

  assert.deepEqual(history, { status: 'fulfilled', value: { records: [] } })
  assert.deepEqual(heatmap, { status: 'fulfilled', value: { days: {} } })
})

test('history can fail while heatmap data still succeeds', async () => {
  const [history, heatmap] = await loadIndependentRequests([
    async () => { throw new Error('History service unavailable') },
    async () => ({ days: { '2026-12-01': { count: 1, minutes: 20, classes: ['Flow'] } } }),
  ])

  assert.equal(history.status, 'rejected')
  assert.equal(heatmap.status, 'fulfilled')
  assert.equal(heatmap.value.days['2026-12-01'].count, 1)
})
