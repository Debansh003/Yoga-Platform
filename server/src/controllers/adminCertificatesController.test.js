import test from 'node:test'
import assert from 'node:assert/strict'
import {
  backfillAdminMilestone,
  createAdminCertificateTemplate,
  createAdminMilestone,
  getAdminCertificatesHealth,
  manualIssueAdminCertificate,
  previewAdminCertificateTemplate,
  regenerateAdminCertificate,
  reinstateAdminCertificate,
  revokeAdminCertificate,
  updateAdminCertificateTemplate,
} from './adminCertificatesController.js'

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value
    },
    json(payload) {
      this.body = payload
      return this
    },
    send(payload) {
      this.body = payload
      return this
    },
  }
}

test('createAdminMilestone validates key and creates milestone with audit log', async () => {
  const audits = []
  const db = {
    $transaction: async (fn) =>
      fn({
        milestone: {
          create: async ({ data }) => ({ id: 'm-new', ...data, template: null }),
        },
        auditLog: {
          create: async ({ data }) => {
            audits.push(data)
            return data
          },
        },
      }),
  }

  const badRes = createResponse()
  await createAdminMilestone(
    { dbUser: { id: 'adm-1' }, body: { key: 'bad key!', name: 'X', type: 'CLASS_COUNT', threshold: 5, bodyTemplate: 'completed {count} classes' } },
    badRes,
    db,
  )
  assert.equal(badRes.statusCode, 400)

  const okRes = createResponse()
  await createAdminMilestone(
    {
      dbUser: { id: 'adm-1' },
      body: {
        key: 'streak_7',
        name: '7-Day Streak',
        type: 'STREAK_DAYS',
        threshold: 7,
        bodyTemplate: 'maintained a {streak}-day mindfulness streak.',
      },
    },
    okRes,
    db,
  )
  assert.equal(okRes.statusCode, 201)
  assert.equal(audits[0].action, 'ADMIN_MILESTONE_CREATE')
})

test('createAdminCertificateTemplate and updateAdminCertificateTemplate enforce single default', async () => {
  const unsetCalls = []
  const db = {
    certificateTemplate: {
      findUnique: async () => ({
        id: 'tpl-1',
        name: 'Classic',
        version: 1,
        isDefault: true,
        layout: {},
      }),
    },
    $transaction: async (fn) =>
      fn({
        certificateTemplate: {
          updateMany: async (args) => {
            unsetCalls.push(args)
            return { count: 1 }
          },
          create: async ({ data }) => ({ id: 'tpl-2', version: 1, ...data }),
          update: async ({ data }) => ({ id: 'tpl-1', version: 2, ...data }),
        },
        auditLog: {
          create: async () => ({}),
        },
      }),
  }

  const createRes = createResponse()
  await createAdminCertificateTemplate(
    { dbUser: { id: 'adm-1' }, body: { name: 'Festive', isDefault: true } },
    createRes,
    db,
  )
  assert.equal(createRes.statusCode, 201)
  assert.equal(unsetCalls.length, 1)

  const clearDefaultRes = createResponse()
  await updateAdminCertificateTemplate(
    { dbUser: { id: 'adm-1' }, params: { id: 'tpl-1' }, body: { isDefault: false } },
    clearDefaultRes,
    db,
  )
  assert.equal(clearDefaultRes.statusCode, 400)
})

test('previewAdminCertificateTemplate streams rendered PDF buffer', async () => {
  const db = {
    certificateTemplate: {
      findUnique: async () => ({
        id: 'tpl-1',
        name: 'Classic',
        version: 1,
        issuerName: 'ZenFlow Yoga',
        signerName: 'Meera Kapoor',
        signerTitle: 'Head of Practice',
        layout: null,
      }),
    },
  }
  const res = createResponse()
  await previewAdminCertificateTemplate(
    { params: { id: 'tpl-1' }, body: { holderName: 'Preview Yogi' } },
    res,
    db,
    {
      generateCertificatePdf: async () => ({
        pdfBuffer: Buffer.from('%PDF-1.7\n'),
      }),
    },
  )
  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['content-type'], 'application/pdf')
  assert.equal(Buffer.isBuffer(res.body), true)
})

test('manualIssueAdminCertificate, revoke, reinstate, and regenerate write events + audit logs', async () => {
  const createdEvents = []
  const createdJobs = []
  const createdAudits = []

  const state = { status: 'ISSUED', renderStatus: 'READY', pdfPath: 'u1/ZF-MANUAL2345.pdf' }

  const db = {
    $transaction: async (fn) =>
      fn({
        user: {
          findUnique: async () => ({ id: 'u1', name: 'Student One', locale: 'en', deletedAt: null }),
        },
        milestone: { findUnique: async () => null },
        certificateTemplate: {
          findFirst: async () => ({ id: 'tpl-1', version: 1 }),
        },
        certificate: {
          findUnique: async () => ({
            id: 'c-1',
            code: 'ZF-MANUAL2345',
            userId: 'u1',
            status: state.status,
            renderStatus: state.renderStatus,
            pdfSha256: 'existing-sha256',
          }),
          create: async ({ data }) => ({ id: 'c-new', ...data }),
          update: async ({ data }) => {
            Object.assign(state, data)
            return { id: 'c-1', ...state }
          },
        },
        certificateEvent: {
          create: async ({ data }) => {
            createdEvents.push(data.type)
            return data
          },
        },
        outboxJob: {
          create: async ({ data }) => {
            createdJobs.push(data.type)
            return data
          },
        },
        auditLog: {
          create: async ({ data }) => {
            createdAudits.push(data.action)
            return data
          },
        },
      }),
  }

  const issueRes = createResponse()
  await manualIssueAdminCertificate(
    {
      dbUser: { id: 'adm-1' },
      body: {
        userId: 'u1',
        title: 'Special Recognition',
        description: 'Recognized for community mentoring across sessions.',
        reason: 'Instructor nominated mentor award',
      },
    },
    issueRes,
    db,
  )
  assert.equal(issueRes.statusCode, 201)

  const revokeRes = createResponse()
  await revokeAdminCertificate(
    { dbUser: { id: 'adm-1' }, params: { id: 'c-1' }, body: { reason: 'Issued in duplicate test' } },
    revokeRes,
    db,
  )
  assert.equal(revokeRes.statusCode, 200)
  assert.equal(state.status, 'REVOKED')

  const reinstateRes = createResponse()
  await reinstateAdminCertificate(
    { dbUser: { id: 'adm-1' }, params: { id: 'c-1' }, body: { reason: 'Verified attendance match' } },
    reinstateRes,
    db,
  )
  assert.equal(reinstateRes.statusCode, 200)
  assert.equal(state.status, 'ISSUED')

  const regenRes = createResponse()
  await regenerateAdminCertificate({ dbUser: { id: 'adm-1' }, params: { id: 'c-1' } }, regenRes, db)
  assert.equal(regenRes.statusCode, 200)
  assert.equal(state.renderStatus, 'PENDING')

  assert.deepEqual(createdEvents, ['MANUAL_ISSUE', 'REVOKED', 'REINSTATED', 'REGENERATED'])
  assert.deepEqual(createdJobs, ['certificate.render', 'certificate.render'])
  assert.deepEqual(createdAudits, [
    'ADMIN_CERTIFICATE_MANUAL_ISSUE',
    'ADMIN_CERTIFICATE_REVOKE',
    'ADMIN_CERTIFICATE_REINSTATE',
    'ADMIN_CERTIFICATE_REGENERATE',
  ])
})

test('backfillAdminMilestone defaults to dryRun:true and getAdminCertificatesHealth summarizes counts', async () => {
  let receivedArgs = null
  const res = createResponse()
  await backfillAdminMilestone(
    { dbUser: { id: 'adm-1' }, params: { id: 'm-1' }, body: {} },
    res,
    {
      runMilestoneBackfill: async (args) => {
        receivedArgs = args
        return { dryRun: true, eligibleCount: 4, issuedCount: 0, samples: [] }
      },
    },
  )
  assert.equal(res.statusCode, 200)
  assert.equal(receivedArgs.dryRun, true)

  const healthRes = createResponse()
  await getAdminCertificatesHealth({}, healthRes, {
    certificate: {
      count: async () => 2,
      findFirst: async () => null,
    },
  })
  assert.equal(healthRes.statusCode, 200)
  assert.equal(healthRes.body.failedCount, 2)
})
