import test from 'node:test'
import assert from 'node:assert/strict'
import { verifyCertificateByCode } from './publicCertificatesController.js'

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
  }
}

test('verifyCertificateByCode returns 404 without querying DB on invalid code format', async () => {
  let queried = false
  const db = {
    certificate: {
      async findUnique() {
        queried = true
        return null
      },
    },
  }
  const res = createResponse()
  await verifyCertificateByCode({ params: { code: 'ZF-BAD01OIL' }, ip: '127.0.0.1' }, res, db, {
    checkRateLimit: () => {},
  })
  assert.equal(res.statusCode, 404)
  assert.equal(queried, false)
  assert.equal(res.body.valid, false)
  assert.equal(res.body.status, 'NOT_FOUND')
})

test('verifyCertificateByCode returns ISSUED verification payload with zero PII and increments verifyCount', async () => {
  let updatedArgs = null
  const db = {
    certificate: {
      async findUnique() {
        return {
          id: 'cert-1',
          code: 'ZF-2345ABCDEF',
          status: 'ISSUED',
          title: 'Certificate of Completion',
          holderName: 'Ananya Deshmukh',
          description: 'Completed 30 classes.',
          metrics: { classes: 30, hours: 25, streak: 10 },
          metadata: { milestoneName: '30-Class Practitioner' },
          issuedAt: new Date('2026-12-01T00:00:00Z'),
          revokedAt: null,
          revokedReason: null,
          pdfSha256: 'sha-hash',
          milestone: { name: '30-Class Practitioner', type: 'CLASS_COUNT', threshold: 30 },
          template: { issuerName: 'ZenFlow Yoga', signerName: 'Meera Kapoor', signerTitle: 'Head of Practice' },
        }
      },
      async update(args) {
        updatedArgs = args
        return {}
      },
    },
  }

  const res = createResponse()
  await verifyCertificateByCode({ params: { code: 'zf-2345abcdef' }, ip: '127.0.0.1' }, res, db, {
    checkRateLimit: () => {},
  })
  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['cache-control'], 'no-store')
  assert.equal(res.body.valid, true)
  assert.equal(res.body.status, 'ISSUED')
  assert.equal(res.body.holderName, 'Ananya Deshmukh')
  assert.equal('email' in res.body, false)
  assert.equal('userId' in res.body, false)
  assert.deepEqual(updatedArgs.data.verifyCount, { increment: 1 })
})

test('verifyCertificateByCode clearly reports REVOKED certificates', async () => {
  const db = {
    certificate: {
      async findUnique() {
        return {
          id: 'cert-2',
          code: 'ZF-9876ZYXWVU',
          status: 'REVOKED',
          title: 'Certificate of Completion',
          holderName: 'Test Holder',
          description: 'Completed 10 classes.',
          metrics: { classes: 10, hours: 8 },
          issuedAt: new Date('2026-12-01T00:00:00Z'),
          revokedAt: new Date('2026-12-02T00:00:00Z'),
          revokedReason: 'Attendance audit correction',
          milestone: { name: '10-Class Foundation' },
          template: null,
        }
      },
      async update() {
        return {}
      },
    },
  }

  const res = createResponse()
  await verifyCertificateByCode({ params: { code: 'ZF-9876ZYXWVU' }, ip: '127.0.0.1' }, res, db, {
    checkRateLimit: () => {},
  })
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.valid, false)
  assert.equal(res.body.status, 'REVOKED')
  assert.equal(res.body.revokedReason, 'Attendance audit correction')
})

test('verifyCertificateByCode enforces rate limit with 429', async () => {
  const res = createResponse()
  await verifyCertificateByCode({ params: { code: 'ZF-2345ABCDEF' }, ip: '1.2.3.4' }, res, {}, {
    checkRateLimit: () => {
      const err = new Error('Too many requests. Please try again later.')
      err.statusCode = 429
      err.code = 'RATE_LIMITED'
      throw err
    },
  })
  assert.equal(res.statusCode, 429)
  assert.equal(res.body.code, 'RATE_LIMITED')
})
