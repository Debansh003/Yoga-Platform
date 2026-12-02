import test from 'node:test'
import assert from 'node:assert/strict'
import { handleCertificateRenderJob } from './certificate-render.handler.js'

test('handleCertificateRenderJob verifies PDF checksum in memory and records READY + notification + events without object storage', async () => {
  const updates = []
  const events = []
  const notifications = []

  const txProxy = {
    certificate: {
      update: async ({ data }) => {
        updates.push(data)
        return data
      },
    },
    certificateEvent: {
      create: async ({ data }) => {
        events.push(data.type)
        return data
      },
    },
    notification: {
      findFirst: async () => null,
      create: async ({ data }) => {
        notifications.push(data)
        return data
      },
    },
  }

  const db = {
    certificate: {
      findUnique: async () => ({
        id: 'cert-1',
        userId: 'user-1',
        code: 'ZF-WORKER1234',
        title: 'Certificate of Completion',
        holderName: 'Ananya',
        description: 'Completed 1 class.',
        status: 'ISSUED',
        renderStatus: 'READY',
        renderAttempts: 0,
        issuedAt: new Date('2026-12-01T00:00:00Z'),
        milestone: { id: 'm1', key: 'classes_1', name: '1-Class First Step' },
        template: null,
      }),
    },
    $transaction: async (fn) => fn(txProxy),
  }

  const res = await handleCertificateRenderJob(
    { certificateId: 'cert-1' },
    { attempts: 1, maxAttempts: 5 },
    {
      db,
      generateCertificatePdf: async () => ({
        pdfBuffer: Buffer.from('%PDF-1.7\n'),
        sha256: 'deadbeef',
        sizeBytes: 9,
      }),
      logger: { info() {}, error() {} },
    },
  )

  assert.equal(res.rendered, true)
  assert.equal(res.sha256, 'deadbeef')
  assert.deepEqual(events, ['RENDER_STARTED', 'RENDER_SUCCEEDED', 'EMAILED'])
  assert.equal(notifications.length, 1)
  assert.equal(updates[1].renderStatus, 'READY')
  assert.equal(updates[1].pdfPath, null)
  assert.equal(updates[1].pdfSha256, 'deadbeef')
})

test('handleCertificateRenderJob marks FAILED when maxAttempts exhausted', async () => {
  const updates = []
  const events = []

  const txProxy = {
    certificate: {
      update: async ({ data }) => {
        updates.push(data)
        return data
      },
    },
    certificateEvent: {
      create: async ({ data }) => {
        events.push(data)
        return data
      },
    },
  }

  const db = {
    certificate: {
      findUnique: async () => ({
        id: 'cert-2',
        userId: 'user-1',
        code: 'ZF-FAIL123456',
        status: 'ISSUED',
        renderStatus: 'READY',
        template: null,
      }),
    },
    $transaction: async (fn) => fn(txProxy),
  }

  await assert.rejects(
    () =>
      handleCertificateRenderJob(
        { certificateId: 'cert-2' },
        { attempts: 5, maxAttempts: 5 },
        {
          db,
          generateCertificatePdf: async () => {
            throw new Error('Font embed failed')
          },
          logger: { info() {}, error() {} },
        },
      ),
    /Font embed failed/,
  )

  assert.equal(updates[1].renderStatus, 'FAILED')
  assert.equal(events[1].type, 'RENDER_FAILED')
  assert.equal(events[1].metadata.exhausted, true)
})
