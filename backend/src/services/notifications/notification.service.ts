import type { NotificationType } from '@krikbuzz/shared';
import { Notification } from '../../models/Notification.js';
import { toNotificationDTO } from '../../utils/mappers.js';
import { broadcastToUser } from '../websocket/broadcaster.js';

export async function createNotificationSafe(params: {
  userId: string;
  matchId?: string;
  dedupKey?: string;
  type: NotificationType;
  title: string;
  message: string;
}): Promise<void> {
  try {
    const doc = await Notification.create({
      userId: params.userId,
      matchId: params.matchId || '',
      dedupKey: params.dedupKey,
      type: params.type,
      title: params.title,
      message: params.message,
    });
    broadcastToUser(params.userId, {
      type: 'notification',
      eventId: String(doc._id),
      matchId: params.matchId,
      data: toNotificationDTO(doc),
    });
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      // Deduplicated notification, safe to ignore
      return;
    }
    throw err;
  }
}
