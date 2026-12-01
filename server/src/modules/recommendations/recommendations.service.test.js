import assert from 'node:assert/strict'
import test from 'node:test'
import { rankSessionsForUser } from './recommendations.service.js'

const baseNow = new Date('2026-12-01T06:00:00Z') // 11:30 AM IST (Asia/Kolkata)

function makeSession({ id, style, level = 'BEGINNER', durationMin = 30, hoursFromNow = 12, bookedCount = 2, capacity = 10 }) {
  const startsAt = new Date(baseNow.getTime() + hoursFromNow * 60 * 60 * 1000)
  return {
    id,
    classId: `cls-${id}`,
    startsAt,
    endsAt: new Date(startsAt.getTime() + durationMin * 60_000),
    bookedCount,
    capacity,
    class: {
      title: `${style} Session ${id}`,
      style,
      level,
      durationMin,
    },
  }
}

test('ranks preferred style, 20-45m duration, and beginner level highest within 72h', () => {
  const sessions = [
    makeSession({ id: 'power', style: 'POWER', level: 'BEGINNER', durationMin: 60, hoursFromNow: 10 }),
    makeSession({ id: 'hatha-long', style: 'HATHA', level: 'BEGINNER', durationMin: 60, hoursFromNow: 10 }),
    makeSession({ id: 'yin-sweet', style: 'YIN', level: 'BEGINNER', durationMin: 30, hoursFromNow: 12 }),
    makeSession({ id: 'hatha-sweet', style: 'HATHA', level: 'ALL_LEVELS', durationMin: 35, hoursFromNow: 14 }),
  ]

  const result = rankSessionsForUser(
    sessions,
    { preferredStyles: ['YIN', 'HATHA'], timezone: 'Asia/Kolkata' },
    [],
    { now: baseNow, limit: 4 },
  )

  assert.equal(result.fallbackTier, 'primary_72h')
  assert.equal(result.items[0].id, 'yin-sweet')
  assert.equal(result.items[1].id, 'hatha-sweet')
})

test('filters out intense styles when limitations include pregnancy or back injury', () => {
  const sessions = [
    makeSession({ id: 'power-1', style: 'POWER', level: 'BEGINNER', durationMin: 30, hoursFromNow: 6 }),
    makeSession({ id: 'ashtanga-1', style: 'ASHTANGA', level: 'BEGINNER', durationMin: 30, hoursFromNow: 8 }),
    makeSession({ id: 'prenatal-1', style: 'PRENATAL', level: 'ALL_LEVELS', durationMin: 30, hoursFromNow: 24 }),
    makeSession({ id: 'yin-1', style: 'YIN', level: 'BEGINNER', durationMin: 30, hoursFromNow: 24 }),
  ]

  const pregnant = rankSessionsForUser(
    sessions,
    { preferredStyles: ['POWER', 'PRENATAL'], timezone: 'Asia/Kolkata' },
    ['pregnancy'],
    { now: baseNow },
  )

  assert.equal(pregnant.items.some((s) => s.class.style === 'POWER'), false)
  assert.equal(pregnant.items.some((s) => s.class.style === 'ASHTANGA'), false)
  assert.equal(pregnant.items[0].id, 'prenatal-1')
})

test('cascades through 7d and relaxed-style fallbacks when 72h primary pool is empty', () => {
  const sessions7d = [
    makeSession({ id: 'yin-day5', style: 'YIN', level: 'BEGINNER', durationMin: 30, hoursFromNow: 110 }),
    makeSession({ id: 'yin-day6', style: 'YIN', level: 'BEGINNER', durationMin: 30, hoursFromNow: 120 }),
  ]
  const widened = rankSessionsForUser(
    sessions7d,
    { preferredStyles: ['YIN'], timezone: 'Asia/Kolkata' },
    [],
    { now: baseNow },
  )
  assert.equal(widened.fallbackTier, 'widened_7d')
  assert.equal(widened.items.length, 2)

  const relaxed = rankSessionsForUser(
    [makeSession({ id: 'hatha-day2', style: 'HATHA', level: 'BEGINNER', durationMin: 30, hoursFromNow: 24 })],
    { preferredStyles: ['VINYASA'], timezone: 'Asia/Kolkata' },
    [],
    { now: baseNow },
  )
  assert.equal(relaxed.fallbackTier, 'relaxed_style_7d')
  assert.equal(relaxed.items[0].id, 'hatha-day2')

  const empty = rankSessionsForUser([], { preferredStyles: ['YIN'] }, [], { now: baseNow })
  assert.equal(empty.fallbackTier, 'none')
  assert.equal(empty.items.length, 0)
})
