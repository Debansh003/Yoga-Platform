import test from 'node:test'
import assert from 'node:assert/strict'
import {
  generateCertificateCode,
  generateUniqueCertificateCode,
  isValidCertificateCodeFormat,
  renderCertificateBody,
  sanitizeHolderName,
} from './certificates.codes.js'
import {
  computeMetricsFromRecords,
  getMetricValueForMilestone,
} from './certificates.metrics.js'
import { CertificatesService } from './certificates.service.js'

test('generateCertificateCode produces ZF-XXXXXXXXXX without ambiguous characters', async () => {
  for (let i = 0; i < 40; i += 1) {
    const code = generateCertificateCode()
    assert.match(code, /^ZF-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{10}$/)
    assert.equal(/[0O1IL]/.test(code.slice(3)), false)
    assert.equal(isValidCertificateCodeFormat(code), true)
  }

  let checks = 0
  const unique = await generateUniqueCertificateCode(async () => {
    checks += 1
    return checks < 2
  })
  assert.equal(checks, 2)
  assert.equal(isValidCertificateCodeFormat(unique), true)
})

test('sanitizeHolderName strips control characters and normalizes fallback', () => {
  assert.equal(sanitizeHolderName('  Aarav\n\tSharma\u0007  '), 'Aarav Sharma')
  assert.equal(sanitizeHolderName('आरव शर्मा'), 'आरव शर्मा')
  assert.equal(sanitizeHolderName('ਸਿਮਰਨ ਕੌਰ'), 'ਸਿਮਰਨ ਕੌਰ')
  assert.equal(sanitizeHolderName('\u0000\n   '), 'ZenFlow Practitioner')
  assert.equal(sanitizeHolderName('A'.repeat(150)).length, 120)
})

test('renderCertificateBody substitutes milestone tokens safely', () => {
  const rendered = renderCertificateBody(
    '{name} finished {count} classes ({hours} hrs) on a {streak}-day streak for {milestone}.',
    {
      name: 'Meera\nRao',
      count: 30,
      hours: 22.5,
      streak: 14,
      milestone: '30-Class Practitioner',
    },
  )
  assert.equal(
    rendered,
    'Meera Rao finished 30 classes (22.5 hrs) on a 14-day streak for 30-Class Practitioner.',
  )
})

test('computeMetricsFromRecords counts distinct attended sessions, exact whole hours, and streaks', () => {
  const refNow = new Date('2026-12-02T10:00:00Z')
  const records = [
    // Duplicate attendance row on same session should count once, picking highest minutes
    {
      id: 'a1',
      sessionId: 's1',
      status: 'ATTENDED',
      minutesAttended: 60,
      booking: { status: 'COMPLETED' },
      session: { startsAt: new Date('2026-12-02T05:00:00Z'), status: 'COMPLETED' },
    },
    {
      id: 'a1-dup',
      sessionId: 's1',
      status: 'ATTENDED',
      minutesAttended: 45,
      booking: { status: 'COMPLETED' },
      session: { startsAt: new Date('2026-12-02T05:00:00Z'), status: 'COMPLETED' },
    },
    {
      id: 'a2',
      sessionId: 's2',
      status: 'LATE',
      minutesAttended: 5939,
      booking: { status: 'BOOKED' },
      session: { startsAt: new Date('2026-12-01T05:00:00Z'), status: 'COMPLETED' },
    },
    // Cancelled session & MISSED should be ignored
    {
      id: 'a3',
      sessionId: 's3',
      status: 'ATTENDED',
      minutesAttended: 120,
      booking: { status: 'COMPLETED' },
      session: { startsAt: new Date('2026-11-30T05:00:00Z'), status: 'CANCELLED' },
    },
    {
      id: 'a4',
      sessionId: 's4',
      status: 'MISSED',
      minutesAttended: 0,
      booking: { status: 'COMPLETED' },
      session: { startsAt: new Date('2026-11-29T05:00:00Z'), status: 'COMPLETED' },
    },
  ]

  const metrics = computeMetricsFromRecords(records, 'Asia/Kolkata', refNow)
  assert.equal(metrics.classes, 2)
  assert.equal(metrics.totalMinutes, 5999)
  assert.equal(metrics.completedHours, 99) // 5999 min must not round up to 100 completed hours
  assert.equal(metrics.currentStreak, 2)
  assert.equal(getMetricValueForMilestone(metrics, 'CLASS_COUNT'), 2)
  assert.equal(getMetricValueForMilestone(metrics, 'TOTAL_HOURS'), 99)
  assert.equal(getMetricValueForMilestone(metrics, 'STREAK_DAYS'), 2)
})

test('computeMetricsFromRecords ignores SCHEDULED or LIVE sessions until session is COMPLETED', () => {
  const refNow = new Date('2026-12-02T10:00:00Z')
  const metricsBeforeCompletion = computeMetricsFromRecords(
    [
      {
        id: 'a-live',
        sessionId: 's-live',
        status: 'ATTENDED',
        minutesAttended: 45,
        booking: { status: 'BOOKED' },
        session: { startsAt: new Date('2026-12-02T05:00:00Z'), status: 'LIVE' },
      },
      {
        id: 'a-scheduled',
        sessionId: 's-sched',
        status: 'ATTENDED',
        minutesAttended: 60,
        booking: { status: 'BOOKED' },
        session: { startsAt: new Date('2026-12-02T07:00:00Z'), status: 'SCHEDULED' },
      },
    ],
    'Asia/Kolkata',
    refNow,
  )
  assert.equal(metricsBeforeCompletion.classes, 0)
  assert.equal(metricsBeforeCompletion.totalMinutes, 0)
  assert.equal(metricsBeforeCompletion.currentStreak, 0)
})

function createMockRepository(state) {
  return {
    async acquireUserLock(_tx, userId) {
      state.locks.push(userId)
    },
    async findUserBasic(_tx, userId) {
      return state.users.get(userId) || null
    },
    async findActiveMilestones(_tx, milestoneIds) {
      const list = state.milestones.filter((m) => m.isActive)
      if (!milestoneIds?.length) return list
      return list.filter((m) => milestoneIds.includes(m.id))
    },
    async findMilestoneById(_db, milestoneId) {
      return state.milestones.find((m) => m.id === milestoneId) || null
    },
    async findDefaultTemplate() {
      return state.defaultTemplate
    },
    async findIssuedMilestoneIds(_tx, userId) {
      return new Set(
        state.certificates.filter((c) => c.userId === userId).map((c) => c.milestoneId),
      )
    },
    async codeExists(_tx, code) {
      return state.certificates.some((c) => c.code === code)
    },
    async insertIssuedCertificateIdempotent(_tx, data) {
      if (state.forceConflictOnMilestoneId === data.milestoneId) {
        return null
      }
      const duplicate = state.certificates.find(
        (c) => c.userId === data.userId && c.milestoneId === data.milestoneId,
      )
      if (duplicate) return null
      const row = { id: `cert_${state.certificates.length + 1}`, ...data, status: 'ISSUED', renderStatus: 'PENDING' }
      state.certificates.push(row)
      return row
    },
    async createCertificateEvents(_tx, evts) {
      state.events.push(...evts)
      return { count: evts.length }
    },
    async enqueueRenderJobs(_tx, jobs) {
      state.outboxJobs.push(...jobs)
      return { count: jobs.length }
    },
    async createAuditLog(_tx, log) {
      state.auditLogs.push(log)
      return log
    },
    async findBackfillCandidateUsers(_db, milestoneId, { afterId }) {
      const candidates = [...state.users.values()].filter(
        (u) =>
          !u.deletedAt &&
          (!afterId || u.id > afterId) &&
          !state.certificates.some((c) => c.userId === u.id && c.milestoneId === milestoneId),
      )
      return candidates
    },
  }
}

test('evaluateMilestones locks per user, issues eligible milestones, and records events + outbox jobs', async () => {
  const state = {
    locks: [],
    certificates: [],
    events: [],
    outboxJobs: [],
    auditLogs: [],
    defaultTemplate: { id: 'tpl-1', version: 2, issuerName: 'ZenFlow Yoga' },
    users: new Map([
      ['u-1', { id: 'u-1', name: 'Simran\nKaur', locale: 'pa', timezone: 'Asia/Kolkata', deletedAt: null }],
    ]),
    milestones: [
      {
        id: 'm-10',
        key: 'classes_10',
        name: '10-Class Foundation',
        type: 'CLASS_COUNT',
        threshold: 10,
        certificateTitle: 'Certificate of Completion',
        bodyTemplate: 'has completed {count} classes ({hours} hours).',
        isActive: true,
        template: null,
      },
      {
        id: 'm-100h',
        key: 'hours_100',
        name: '100 Hours of Practice',
        type: 'TOTAL_HOURS',
        threshold: 100,
        certificateTitle: 'Certificate of Completion',
        bodyTemplate: 'has completed {hours} hours.',
        isActive: true,
        template: null,
      },
    ],
  }

  const repository = createMockRepository(state)
  const service = new CertificatesService({
    db: { $transaction: async (fn) => fn({}) },
    repository,
    logger: { info() {}, warn() {} },
    computeMetrics: async () => ({
      classes: 12,
      totalMinutes: 660,
      totalHours: 11,
      completedHours: 11,
      currentStreak: 4,
      longestStreak: 5,
    }),
  })

  const first = await service.evaluateMilestones({}, 'u-1', { actorId: 'inst-1' })
  assert.deepEqual(state.locks, ['u-1'])
  assert.equal(first.issued.length, 1)
  assert.equal(first.issued[0].milestoneKey, 'classes_10')
  assert.equal(state.certificates[0].holderName, 'Simran Kaur')
  assert.equal(state.certificates[0].templateVersion, 2)
  assert.equal(state.certificates[0].locale, 'pa')
  assert.equal(state.events.length, 1)
  assert.equal(state.events[0].type, 'ISSUED')
  assert.equal(state.outboxJobs.length, 1)

  // Re-evaluating should issue 0 duplicates
  const second = await service.evaluateMilestones({}, 'u-1')
  assert.equal(second.issued.length, 0)
  assert.equal(state.certificates.length, 1)
  assert.equal(state.outboxJobs.length, 1)
})

test('evaluateMilestones handles ON CONFLICT null return cleanly and skips deleted users', async () => {
  const state = {
    locks: [],
    certificates: [],
    events: [],
    outboxJobs: [],
    auditLogs: [],
    forceConflictOnMilestoneId: 'm-10',
    defaultTemplate: { id: 'tpl-1', version: 1, issuerName: 'ZenFlow Yoga' },
    users: new Map([
      ['u-active', { id: 'u-active', name: 'Active Yogi', locale: 'en', timezone: 'Asia/Kolkata', deletedAt: null }],
      ['u-deleted', { id: 'u-deleted', name: 'Deleted Yogi', locale: 'en', timezone: 'Asia/Kolkata', deletedAt: new Date() }],
    ]),
    milestones: [
      {
        id: 'm-10',
        key: 'classes_10',
        name: '10-Class Foundation',
        type: 'CLASS_COUNT',
        threshold: 10,
        certificateTitle: 'Certificate of Completion',
        bodyTemplate: 'completed {count}',
        isActive: true,
        template: null,
      },
    ],
  }

  const service = new CertificatesService({
    db: { $transaction: async (fn) => fn({}) },
    repository: createMockRepository(state),
    logger: { info() {}, warn() {} },
    computeMetrics: async () => ({
      classes: 15,
      totalMinutes: 900,
      totalHours: 15,
      completedHours: 15,
      currentStreak: 3,
      longestStreak: 3,
    }),
  })

  const conflictRun = await service.evaluateMilestones({}, 'u-active')
  assert.equal(conflictRun.issued.length, 0)
  assert.equal(state.events.length, 0)
  assert.equal(state.outboxJobs.length, 0)

  const deletedRun = await service.evaluateMilestones({}, 'u-deleted')
  assert.equal(deletedRun.issued.length, 0)
})

test('runMilestoneBackfill supports dryRun preview and committed batch issuance', async () => {
  const state = {
    locks: [],
    certificates: [],
    events: [],
    outboxJobs: [],
    auditLogs: [],
    defaultTemplate: { id: 'tpl-1', version: 1, issuerName: 'ZenFlow Yoga' },
    users: new Map([
      ['u-1', { id: 'u-1', name: 'Eligible One', locale: 'en', timezone: 'Asia/Kolkata', deletedAt: null }],
      ['u-2', { id: 'u-2', name: 'Not Ready', locale: 'en', timezone: 'Asia/Kolkata', deletedAt: null }],
    ]),
    milestones: [
      {
        id: 'm-10',
        key: 'classes_10',
        name: '10-Class Foundation',
        type: 'CLASS_COUNT',
        threshold: 10,
        certificateTitle: 'Certificate of Completion',
        bodyTemplate: 'has completed {count} classes.',
        isActive: true,
        template: null,
      },
    ],
  }

  const service = new CertificatesService({
    db: { $transaction: async (fn) => fn({}) },
    repository: createMockRepository(state),
    logger: { info() {}, warn() {} },
    computeMetrics: async (_db, userId) => ({
      classes: userId === 'u-1' ? 14 : 4,
      totalMinutes: 600,
      totalHours: 10,
      completedHours: 10,
      currentStreak: 2,
      longestStreak: 2,
    }),
  })

  const dry = await service.runMilestoneBackfill({
    milestoneId: 'm-10',
    dryRun: true,
    actorId: 'admin-1',
  })
  assert.equal(dry.dryRun, true)
  assert.equal(dry.eligibleCount, 1)
  assert.equal(dry.issuedCount, 0)
  assert.equal(dry.samples.length, 1)
  assert.equal(state.certificates.length, 0)
  assert.equal(state.auditLogs.length, 0)

  const live = await service.runMilestoneBackfill({
    milestoneId: 'm-10',
    dryRun: false,
    actorId: 'admin-1',
  })
  assert.equal(live.dryRun, false)
  assert.equal(live.issuedCount, 1)
  assert.equal(state.certificates.length, 1)
  assert.equal(state.auditLogs.length, 1)
  assert.equal(state.auditLogs[0].action, 'CERTIFICATE_BACKFILL')
})
