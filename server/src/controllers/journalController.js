import prisma from '../config/prisma.js'

export async function getJournalEntries(req, res) {
  try {
    const entries = await prisma.journalEntry.findMany({
      where: { userId: req.dbUser.id },
      include: {
        session: {
          include: { class: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return res.status(200).json({ entries })
  } catch (error) {
    console.error('Get journal entries error:', error)
    return res.status(500).json({
      error: 'Unable to load journal entries.',
    })
  }
}

export async function createJournalEntry(req, res) {
  try {
    const {
      moodBefore,
      moodAfter,
      energyBefore,
      energyAfter,
      note,
      sessionId,
    } = req.body ?? {}

    const entry = await prisma.journalEntry.create({
      data: {
        userId: req.dbUser.id,
        sessionId: sessionId || null,
        moodBefore: moodBefore ? Number.parseInt(moodBefore, 10) : null,
        moodAfter: moodAfter ? Number.parseInt(moodAfter, 10) : null,
        energyBefore: energyBefore ? Number.parseInt(energyBefore, 10) : null,
        energyAfter: energyAfter ? Number.parseInt(energyAfter, 10) : null,
        note: note?.trim() || null,
      },
    })

    return res.status(200).json({ success: true, entry })
  } catch (error) {
    return res.status(400).json({
      error: error?.message || 'Failed to save journal entry',
    })
  }
}

export async function deleteJournalEntry(req, res) {
  try {
    const deleted = await prisma.journalEntry.deleteMany({
      where: {
        id: req.params.id,
        userId: req.dbUser.id,
      },
    })

    if (deleted.count === 0) {
      return res.status(404).json({ error: 'Journal entry not found.' })
    }

    return res.status(200).json({ success: true })
  } catch (error) {
    console.error('DELETE /api/journal/:id error:', error)
    return res.status(500).json({ error: 'Unable to delete journal entry.' })
  }
}
