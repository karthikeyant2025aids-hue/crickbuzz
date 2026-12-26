import type { Request, Response, NextFunction } from 'express';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/errors.js';
import { toNotificationDTO } from '../utils/mappers.js';

export async function listNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const docs = await Notification.find({ userId }).sort({ createdAt: -1 }).limit(60).lean();
    const unreadCount = await Notification.countDocuments({ userId, readAt: null });

    res.status(200).json({
      notifications: docs.map((d) =>
        toNotificationDTO(d as unknown as Parameters<typeof toNotificationDTO>[0])
      ),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const doc = await Notification.findOneAndUpdate(
      { _id: String(req.params.id), userId: req.user!.id },
      { $set: { readAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!doc) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }
    res.status(200).json({ notification: toNotificationDTO(doc) });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await Notification.updateMany(
      { userId: req.user!.id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    res.status(200).json({ updatedCount: result.modifiedCount });
  } catch (err) {
    next(err);
  }
}
