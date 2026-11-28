import prisma from '../config/prisma.js'

async function getApprovedProfile(dbUser) {
  if (!dbUser?.id || dbUser.role !== 'INSTRUCTOR') return null
  const profile = await prisma.instructorProfile.findUnique({ where: { userId: dbUser.id } })
  if (!profile || profile.approvalStatus !== 'APPROVED' || !profile.isActive) return null
  return profile
}

export async function getInstructorSettings(req, res) {
  try {
    const profile = await getApprovedProfile(req.dbUser)
    if (!profile) return res.status(403).json({ error: 'Approved instructor account required.' })

    const preference = await prisma.notificationPreference.findUnique({ where: { userId: req.dbUser.id } })
    return res.status(200).json({
      settings: {
        emailUpdates: preference?.emailEnabled ?? true,
        classAlerts: preference?.remindersEnabled ?? true,
      },
      preferences: {
        emailEnabled: preference?.emailEnabled ?? true,
        pushEnabled: preference?.pushEnabled ?? true,
        whatsappEnabled: preference?.whatsappEnabled ?? false,
        remindersEnabled: preference?.remindersEnabled ?? true,
        marketingEnabled: preference?.marketingEnabled ?? false,
      },
    })
  } catch (error) {
    console.error('GET instructor settings error:', error)
    return res.status(500).json({ error: 'Unable to load instructor settings.' })
  }
}

export async function updateInstructorSettings(req, res) {
  try {
    const profile = await getApprovedProfile(req.dbUser)
    if (!profile) return res.status(403).json({ error: 'Approved instructor account required.' })

    const body = req.body || {}
    const allowed = ['emailEnabled', 'pushEnabled', 'whatsappEnabled', 'remindersEnabled', 'marketingEnabled', 'emailUpdates', 'classAlerts']
    if (Object.keys(body).some((key) => !allowed.includes(key))) {
      return res.status(400).json({ error: 'One or more settings are not supported.' })
    }

    const data = {}
    for (const key of allowed) {
      if (body[key] !== undefined) {
        if (typeof body[key] !== 'boolean') return res.status(400).json({ error: `${key} must be true or false.` })
        if (key === 'emailUpdates') data.emailEnabled = body[key]
        else if (key === 'classAlerts') data.remindersEnabled = body[key]
        else data[key] = body[key]
      }
    }

    const preference = await prisma.notificationPreference.upsert({
      where: { userId: req.dbUser.id },
      create: { userId: req.dbUser.id, ...data },
      update: data,
    })
    return res.status(200).json({
      success: true,
      settings: {
        emailUpdates: preference.emailEnabled,
        classAlerts: preference.remindersEnabled,
      },
    })
  } catch (error) {
    console.error('PATCH instructor settings error:', error)
    return res.status(500).json({ error: 'Unable to save instructor settings.' })
  }
}

export async function getInstructorNotifications(req, res) {
  try {
    const profile = await getApprovedProfile(req.dbUser)
    if (!profile) return res.status(403).json({ error: 'Approved instructor account required.' })
    const notifications = await prisma.notification.findMany({
      where: { userId: req.dbUser.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    })
    return res.status(200).json({
      notifications: notifications.map((item) => ({
        id: item.id,
        title: item.title,
        message: item.body,
        type: item.type,
        status: item.status,
        read: Boolean(item.readAt),
        readAt: item.readAt?.toISOString() || null,
        createdAt: item.createdAt.toISOString(),
      })),
      unreadCount: notifications.filter((item) => !item.readAt).length,
    })
  } catch (error) {
    console.error('GET instructor notifications error:', error)
    return res.status(500).json({ error: 'Unable to load notifications.' })
  }
}

export async function markInstructorNotificationRead(req, res) {
  try {
    const profile = await getApprovedProfile(req.dbUser)
    if (!profile) return res.status(403).json({ error: 'Approved instructor account required.' })
    const result = await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.dbUser.id },
      data: { readAt: new Date(), status: 'READ' },
    })
    if (result.count !== 1) return res.status(404).json({ error: 'Notification not found.' })
    return res.status(200).json({ success: true })
  } catch (error) {
    console.error('PATCH instructor notification error:', error)
    return res.status(500).json({ error: 'Unable to update notification.' })
  }
}

export async function markAllInstructorNotificationsRead(req, res) {
  try {
    const profile = await getApprovedProfile(req.dbUser)
    if (!profile) return res.status(403).json({ error: 'Approved instructor account required.' })
    await prisma.notification.updateMany({
      where: { userId: req.dbUser.id, readAt: null },
      data: { readAt: new Date(), status: 'READ' },
    })
    return res.status(200).json({ success: true })
  } catch (error) {
    console.error('PATCH instructor notifications error:', error)
    return res.status(500).json({ error: 'Unable to update notifications.' })
  }
}

export async function getInstructorReviews(req, res) {
  try {
    const profile = await getApprovedProfile(req.dbUser)
    if (!profile) return res.status(403).json({ error: 'Approved instructor account required.' })
    const reviews = await prisma.review.findMany({
      where: { instructorId: profile.id, isPublic: true },
      include: {
        user: { select: { name: true, image: true } },
        session: { include: { class: { select: { title: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    })
    const count = reviews.length
    const averageRating = count
      ? Number((reviews.reduce((sum, review) => sum + review.rating, 0) / count).toFixed(2))
      : 0
    return res.status(200).json({
      averageRating,
      reviewCount: count,
      reviews: reviews.map((review) => ({
        id: review.id,
        studentName: review.user.name,
        studentImage: review.user.image,
        rating: review.rating,
        comment: review.comment,
        className: review.session.class.title,
        createdAt: review.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error('GET instructor reviews error:', error)
    return res.status(500).json({ error: 'Unable to load reviews.' })
  }
}

export async function getInstructorRecordings(req, res) {
  try {
    const profile = await getApprovedProfile(req.dbUser)
    if (!profile) return res.status(403).json({ error: 'Approved instructor account required.' })
    const recordings = await prisma.recording.findMany({
      where: {
        session: {
          OR: [
            { class: { instructorId: profile.id } },
            { substituteInstructorId: profile.id },
          ],
        },
      },
      include: {
        session: {
          include: { class: { select: { title: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    })
    return res.status(200).json({
      recordings: recordings.map((recording) => ({
        id: recording.id,
        title: recording.session.class.title,
        className: recording.session.class.title,
        status: recording.status,
        createdAt: recording.createdAt.toISOString(),
        startsAt: recording.session.startsAt.toISOString(),
        durationSec: recording.durationSec,
        url: null,
      })),
    })
  } catch (error) {
    console.error('GET instructor recordings error:', error)
    return res.status(500).json({ error: 'Unable to load recordings.' })
  }
}

export async function getInstructorResources(req, res) {
  try {
    const profile = await getApprovedProfile(req.dbUser)
    if (!profile) return res.status(403).json({ error: 'Approved instructor account required.' })
    const resources = await prisma.classResource.findMany({
      where: { class: { instructorId: profile.id } },
      include: { class: { select: { title: true } } },
      orderBy: { updatedAt: 'desc' },
    })
    return res.status(200).json({
      resources: resources.map((resource) => ({
        id: resource.id,
        title: resource.title,
        className: resource.class.title,
        type: resource.type,
        url: resource.url,
        updatedAt: resource.updatedAt.toISOString(),
        createdAt: resource.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error('GET instructor resources error:', error)
    return res.status(500).json({ error: 'Unable to load resources.' })
  }
}
