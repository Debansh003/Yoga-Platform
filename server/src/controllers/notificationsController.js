import prisma from '../config/prisma.js'

/**
 * GET /api/notifications
 * Returns the latest 30 notifications for the authenticated database user.
 */
export async function getMyNotifications(req, res) {
  try {
    const userId = req.dbUser?.id

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    })

    const unreadCount = notifications.filter((notification) => !notification.readAt).length

    return res.status(200).json({
      notifications,
      unreadCount,
    })
  } catch (error) {
    console.error('Get notifications error:', error)
    return res.status(500).json({ error: 'Unable to load notifications.' })
  }
}

/**
 * POST /api/notifications/read-all
 * Marks all unread notifications belonging to the authenticated user as read.
 */
export async function markAllNotificationsRead(req, res) {
  try {
    const userId = req.dbUser?.id

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    await prisma.notification.updateMany({
      where: {
        userId,
        readAt: null,
      },
      data: {
        readAt: new Date(),
        status: 'READ',
      },
    })

    return res.status(200).json({ success: true })
  } catch (error) {
    console.error('Mark all notifications read error:', error)
    return res.status(500).json({ error: 'Unable to update notifications.' })
  }
}

/**
 * PATCH /api/notifications/:id/read
 * Marks a notification as read only when it belongs to the authenticated user.
 * Like the original Next.js handler, returns success even if no matching row exists.
 */
export async function markNotificationRead(req, res) {
  try {
    const userId = req.dbUser?.id
    const { id } = req.params

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    if (!id) {
      return res.status(400).json({ error: 'Notification ID is required.' })
    }

    await prisma.notification.updateMany({
      where: {
        id,
        userId,
      },
      data: {
        readAt: new Date(),
        status: 'READ',
      },
    })

    return res.status(200).json({ success: true })
  } catch (error) {
    console.error('Mark notification read error:', error)
    return res.status(500).json({ error: 'Unable to update notification.' })
  }
}
