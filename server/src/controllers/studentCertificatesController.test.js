import test from 'node:test'
import assert from 'node:assert/strict'
import {
  downloadMyCertificate,
  getMyCertificateById,
  getMyCertificates,
} from './studentCertificatesController.js'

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

test('getMyCertificates returns certificates scoped strictly to authenticated user', async () => {
  let capturedWhere = null
  const db = {
    certificate: {
      async findMany(query) {
        capturedWhere = query.where
        return [
          {
            id: 'c1',
            code: 'ZF-2345ABCDEF',
            title: 'Certificate of Completion',
            holderName: 'Aarav',
            description: 'Completed 10 classes.',
            locale: 'en',
            status: 'ISSUED',
            renderStatus: 'READY',
            metrics: { classes: 10, hours: 8 },
            issuedAt: new Date('2026-12-01T10:00:00Z'),
            revokedAt: null,
            revokedReason: null,
            reinstatedAt: null,
            verifyCount: 2,
            pdfSizeBytes: 32000,
            milestone: { id: 'm1', key: 'classes_10', name: '10-Class Foundation', type: 'CLASS_COUNT', threshold: 10 },
            template: { issuerName: 'ZenFlow Yoga', signerName: 'Meera Kapoor', signerTitle: 'Head of Practice' },
          },
        ]
      },
    },
  }

  const res = createResponse()
  await getMyCertificates({ dbUser: { id: 'student-1' } }, res, db)

  assert.equal(res.statusCode, 200)
  assert.deepEqual(capturedWhere, { userId: 'student-1' })
  assert.equal(res.body.certificates.length, 1)
  assert.equal(res.body.summary.ready, 1)
  assert.equal(res.body.certificates[0].verifyPath, '/verify/ZF-2345ABCDEF')
})

test('getMyCertificateById returns 404 when certificate belongs to another user', async () => {
  const db = {
    certificate: {
      async findFirst() {
        return null
      },
    },
  }
  const res = createResponse()
  await getMyCertificateById({ dbUser: { id: 'student-1' }, params: { id: 'other-cert' } }, res, db)
  assert.equal(res.statusCode, 404)
})

test('downloadMyCertificate returns 403 for revoked certificates', async () => {
  const db = {
    certificate: {
      async findFirst() {
        return {
          id: 'c1',
          code: 'ZF-REVOKED123',
          status: 'REVOKED',
          renderStatus: 'READY',
        }
      },
    },
  }
  const res = createResponse()
  await downloadMyCertificate({ dbUser: { id: 'u1' }, params: { id: 'c1' } }, res, db)
  assert.equal(res.statusCode, 403)
  assert.equal(res.body.code, 'CERTIFICATE_REVOKED')
})

test('downloadMyCertificate generates and streams deterministic PDF directly in memory', async () => {
  const db = {
    certificate: {
      async findFirst() {
        return {
          id: 'c1',
          code: 'ZF-READY12345',
          status: 'ISSUED',
          renderStatus: 'READY',
          title: 'Certificate of Completion',
          holderName: 'Local Practitioner',
          description: 'Completed 1 live class.',
          issuedAt: new Date('2026-12-02T00:00:00Z'),
          milestone: { id: 'm1', name: '1-Class First Step' },
          template: null,
        }
      },
    },
  }
  const res = createResponse()
  await downloadMyCertificate({ dbUser: { id: 'u1' }, params: { id: 'c1' } }, res, db, {
    generateCertificatePdf: async () => ({
      pdfBuffer: Buffer.from('%PDF-1.7\n'),
      sha256: 'deadbeef',
      sizeBytes: 9,
    }),
  })
  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['content-type'], 'application/pdf')
  assert.match(res.headers['content-disposition'], /zenflow-certificate-ZF-READY12345\.pdf/)
  assert.equal(res.headers['cache-control'], 'no-store')
  assert.equal(Buffer.isBuffer(res.body), true)
})
