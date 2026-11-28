import prisma from '../config/prisma.js'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export async function getInstructorAvailability(req, res) {
  try {
    const profile = await prisma.instructorProfile.findUnique({ where: { userId: req.dbUser.id } })
    if (!profile) return res.status(403).json({ error: 'Instructor profile not found.' })
    const availability = await prisma.instructorAvailability.findMany({
      where: { instructorId: profile.id },
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }],
    })
    return res.status(200).json({
      availability: availability.map((slot) => ({
        id: slot.id,
        day: DAYS[slot.weekday],
        weekday: slot.weekday,
        start: slot.startTime,
        end: slot.endTime,
        timezone: slot.timezone,
      })),
    })
  } catch (error) {
    console.error('GET instructor availability error:', error)
    return res.status(500).json({ error: 'Unable to load availability.' })
  }
}

export async function createInstructorAvailability(req, res) {
  try {
    const { day, start, end } = req.body || {}
    const weekday = typeof day === 'string' ? DAYS.indexOf(day) : Number(day)
    if (weekday < 0 || weekday > 6) return res.status(400).json({ error: 'A valid weekday is required.' })
    if (!TIME.test(start || '') || !TIME.test(end || '') || start >= end) {
      return res.status(400).json({ error: 'Start and end times must be valid and end time must be after start time.' })
    }

    const profile = await prisma.instructorProfile.findUnique({ where: { userId: req.dbUser.id } })
    if (!profile) return res.status(403).json({ error: 'Instructor profile not found.' })

    const conflict = await prisma.instructorAvailability.findFirst({
      where: {
        instructorId: profile.id,
        weekday,
        startTime: { lt: end },
        endTime: { gt: start },
      },
    })
    if (conflict) return res.status(409).json({ error: 'This availability overlaps an existing time slot.' })

    const slot = await prisma.instructorAvailability.create({
      data: {
        instructorId: profile.id,
        weekday,
        startTime: start,
        endTime: end,
        timezone: profile.timezone || 'Asia/Kolkata',
      },
    })
    return res.status(201).json({
      success: true,
      availability: { id: slot.id, day: DAYS[slot.weekday], start: slot.startTime, end: slot.endTime },
    })
  } catch (error) {
    console.error('POST instructor availability error:', error)
    return res.status(500).json({ error: 'Unable to save availability.' })
  }
}

export async function deleteInstructorAvailability(req, res) {
  try {
    const profile = await prisma.instructorProfile.findUnique({ where: { userId: req.dbUser.id } })
    if (!profile) return res.status(403).json({ error: 'Instructor profile not found.' })
    const result = await prisma.instructorAvailability.deleteMany({
      where: { id: req.params.id, instructorId: profile.id },
    })
    if (result.count !== 1) return res.status(404).json({ error: 'Availability slot not found.' })
    return res.status(200).json({ success: true })
  } catch (error) {
    console.error('DELETE instructor availability error:', error)
    return res.status(500).json({ error: 'Unable to delete availability.' })
  }
}
