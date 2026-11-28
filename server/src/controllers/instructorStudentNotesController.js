import prisma from '../config/prisma.js'

async function getInstructorProfile(req) {
  const dbUser = req.dbUser

  if (!dbUser?.id) {
    return { error: 'Authentication required', status: 401 }
  }

  if (dbUser.role !== 'INSTRUCTOR') {
    return { error: 'Forbidden: Instructor role required', status: 403 }
  }

  const profile = await prisma.instructorProfile.findUnique({
    where: { userId: dbUser.id },
  })

  if (!profile) {
    return { error: 'Instructor profile not found or pending', status: 403 }
  }

  if (profile.approvalStatus !== 'APPROVED' || !profile.isActive) {
    return {
      error: `Instructor account is ${String(profile.approvalStatus).toLowerCase()}`,
      status: 403,
    }
  }

  return { profile }
}

// GET /api/instructor/students/:id/notes
export async function getStudentNotes(req, res) {
  try {
    const auth = await getInstructorProfile(req)
    if (auth.error) {
      return res.status(auth.status).json({ error: auth.error })
    }

    const studentId = req.params.id
    if (!studentId) {
      return res.status(400).json({ error: 'Student ID is required' })
    }

    const notes = await prisma.studentNote.findMany({
      where: {
        studentId,
        instructorId: auth.profile.id,
      },
      orderBy: { createdAt: 'desc' },
    })

    return res.status(200).json({ notes })
  } catch (error) {
    console.error('Error in GET student notes:', error)
    return res.status(500).json({ error: 'Failed to fetch student notes' })
  }
}

// POST /api/instructor/students/:id/notes
export async function createStudentNote(req, res) {
  try {
    const auth = await getInstructorProfile(req)
    if (auth.error) {
      return res.status(auth.status).json({ error: auth.error })
    }

    const studentId = req.params.id
    if (!studentId) {
      return res.status(400).json({ error: 'Student ID is required' })
    }

    const content = req.body?.content
    if (typeof content !== 'string' || content.trim().length < 2) {
      return res.status(400).json({
        error: 'Note content cannot be empty',
      })
    }

    const note = await prisma.studentNote.create({
      data: {
        studentId,
        instructorId: auth.profile.id,
        content: content.trim(),
      },
    })

    return res.status(201).json({ success: true, note })
  } catch (error) {
    console.error('Error creating student note:', error)
    return res.status(500).json({ error: 'Failed to create note' })
  }
}
