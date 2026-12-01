import prisma from '../../config/prisma.js'

export class RecommendationsRepository {
  constructor(db = prisma) {
    this.db = db
  }

  async findUserPreferences(userId) {
    return this.db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        timezone: true,
        experienceLevel: true,
        goals: true,
        preferredStyles: true,
        preferredTimes: true,
        preferredDays: true,
        injuries: true,
      },
    })
  }

  async findCandidateSessions({ from, to }) {
    return this.db.classSession.findMany({
      where: {
        status: 'SCHEDULED',
        startsAt: { gt: from, lte: to },
        class: {
          isActive: true,
          instructor: {
            isActive: true,
            approvalStatus: 'APPROVED',
          },
        },
      },
      include: {
        class: {
          include: {
            instructor: {
              include: {
                user: { select: { name: true, image: true } },
              },
            },
          },
        },
      },
      orderBy: { startsAt: 'asc' },
      take: 60,
    })
  }

  async recordFirstBookingShown(userId, count, fallbackTier) {
    return this.db.activationEvent.upsert({
      where: {
        userId_type_dedupeKey: {
          userId,
          type: 'first_booking_shown',
          dedupeKey: 'once',
        },
      },
      update: {},
      create: {
        userId,
        type: 'first_booking_shown',
        dedupeKey: 'once',
        metadata: { count, fallbackTier },
      },
    })
  }
}

export const recommendationsRepository = new RecommendationsRepository()
