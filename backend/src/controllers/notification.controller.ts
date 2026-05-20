import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthenticatedRequest } from '../middleware/auth';

// GET /api/notifications
export const getNotifications = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });

    return res.status(200).json(notifications);
  } catch (error) {
    console.error('Get notifications error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/notifications/read-all
export const readAllNotifications = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true }
    });

    return res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Read all notifications error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// PATCH /api/notifications/:id/read
export const readNotification = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;
  const { id: notificationId } = req.params;
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  try {
    const notification = await prisma.notification.findUnique({
      where: { id: notificationId }
    });

    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    if (notification.userId !== userId) {
      return res.status(403).json({ error: 'Forbidden: Access denied' });
    }

    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { read: true }
    });

    return res.status(200).json(updated);
  } catch (error) {
    console.error('Read notification error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
