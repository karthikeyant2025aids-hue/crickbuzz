import type { Request, Response, NextFunction } from 'express';
import { ChatMessage } from '../models/ChatMessage.js';
import { Match } from '../models/Match.js';
import { Reaction } from '../models/Reaction.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { toChatDTO } from '../utils/mappers.js';
import { checkChatRateLimitShared, checkReactionRateLimit } from '../middleware/rateLimit.middleware.js';
import { moderateChatMessage } from '../services/ai/moderation.service.js';
import { broadcastToMatch } from '../services/websocket/broadcaster.js';

export async function getMatchChat(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || '50'), 10) || 50));

    const docs = await ChatMessage.find({ matchId, moderationStatus: 'approved' })
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    const eventIds = docs.map((d) => String(d._id));
    const reactionAgg = await Reaction.aggregate([
      { $match: { matchId, eventId: { $in: eventIds } } },
      { $group: { _id: { eventId: '$eventId', type: '$reactionType' }, count: { $sum: 1 } } },
    ]);

    const reactionsByEvent = new Map<string, Record<string, number>>();
    for (const r of reactionAgg) {
      const eId = String(r._id.eventId);
      const map = reactionsByEvent.get(eId) || {};
      map[r._id.type] = r.count;
      reactionsByEvent.set(eId, map);
    }

    const messages = docs
      .reverse()
      .map((d) =>
        toChatDTO(
          d as unknown as Parameters<typeof toChatDTO>[0],
          reactionsByEvent.get(String(d._id)) || {}
        )
      );

    res.status(200).json({ messages });
  } catch (err) {
    next(err);
  }
}

export async function postMatchChat(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const { text } = req.body as { text: string };
    const userId = req.user!.id;

    const matchExists = await Match.exists({ matchId });
    if (!matchExists) {
      throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
    }

    const user = await User.findById(userId).select('name avatar role isMuted mutedUntil muteReason');
    if (!user) {
      throw new AppError(401, 'USER_NOT_FOUND', 'User not found');
    }

    if (user.isMuted && (!user.mutedUntil || user.mutedUntil.getTime() > Date.now())) {
      throw new AppError(
        403,
        'USER_MUTED',
        `You are temporarily muted from chat${user.muteReason ? `: ${user.muteReason}` : ''}`
      );
    }

    const rl = await checkChatRateLimitShared(userId);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(Math.ceil(rl.retryAfterMs / 1000)));
      throw new AppError(
        429,
        'CHAT_RATE_LIMITED',
        'You can send at most 5 messages every 10 seconds. Please slow down.'
      );
    }

    // Store plain text only (frontend also renders as plain text, never dangerouslySetInnerHTML)
    const cleanText = text.trim();
    const moderation = await moderateChatMessage(cleanText);

    if (moderation.status === 'rejected') {
      await ChatMessage.create({
        matchId,
        userId,
        userName: user.name,
        userAvatar: user.avatar || '',
        userRole: user.role,
        text: cleanText,
        moderationStatus: 'rejected',
        moderationReason: moderation.reason,
        timestamp: new Date(),
      }).catch(() => undefined);

      throw new AppError(422, 'MODERATION_BLOCKED', moderation.reason);
    }

    if (moderation.status === 'unavailable') {
      await ChatMessage.create({
        matchId,
        userId,
        userName: user.name,
        userAvatar: user.avatar || '',
        userRole: user.role,
        text: cleanText,
        moderationStatus: 'held',
        moderationReason: moderation.reason,
        timestamp: new Date(),
      }).catch(() => undefined);

      throw new AppError(503, 'MODERATION_UNAVAILABLE', moderation.reason);
    }

    const doc = await ChatMessage.create({
      matchId,
      userId,
      userName: user.name,
      userAvatar: user.avatar || '',
      userRole: user.role,
      text: cleanText,
      moderationStatus: 'approved',
      timestamp: new Date(),
    });

    const dto = toChatDTO(doc, {});
    broadcastToMatch(matchId, {
      type: 'chat',
      eventId: dto.id,
      matchId,
      data: dto,
    });

    res.status(201).json({ message: dto });
  } catch (err) {
    next(err);
  }
}

export async function postReaction(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const { eventId, reactionType } = req.body as {
      eventId: string;
      reactionType: 'six' | 'wicket' | 'great_shot' | 'clap' | 'fire' | 'heart';
    };
    const userId = req.user!.id;

    if (!checkReactionRateLimit(userId)) {
      throw new AppError(429, 'RATE_LIMITED', 'Too many reactions. Please pause briefly.');
    }

    await Reaction.findOneAndUpdate(
      { userId, matchId, eventId },
      { $set: { reactionType } },
      { upsert: true, returnDocument: 'after' }
    );

    const agg = await Reaction.aggregate([
      { $match: { matchId, eventId } },
      { $group: { _id: '$reactionType', count: { $sum: 1 } } },
    ]);

    const counts: Record<string, number> = {};
    for (const row of agg) {
      counts[row._id] = row.count;
    }

    broadcastToMatch(matchId, {
      type: 'reaction',
      eventId: `rx-${eventId}-${Date.now()}`,
      matchId,
      data: { targetEventId: eventId, counts },
    });

    res.status(200).json({ eventId, counts });
  } catch (err) {
    next(err);
  }
}
