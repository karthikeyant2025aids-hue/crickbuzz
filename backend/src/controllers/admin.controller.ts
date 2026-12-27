import type { Request, Response, NextFunction } from 'express';
import { isDatabaseReady } from '../config/database.js';
import { isRedisReady } from '../config/redis.js';
import { AdminAuditLog } from '../models/AdminAuditLog.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { toChatDTO, toMatchDTO } from '../utils/mappers.js';
import { getCommentaryQueueStats } from '../services/ai/commentary.service.js';
import { getAIUsageSummary } from '../services/ai/quota.service.js';
import { getProviderStatus, syncRealMatches } from '../services/cricket/providers/providerSync.service.js';
import { addAdminMatchVideo, removeAdminMatchVideo } from '../services/cricket/video.service.js';
import { controlSimulator } from '../services/simulator/simulator.service.js';
import type { CreateMatchVideoInput } from '@krikbuzz/shared';
import { broadcastToMatch } from '../services/websocket/broadcaster.js';
import { subscriptionManager } from '../services/websocket/subscriptionManager.js';

export async function getAdminOverview(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const [
      totalUsers,
      activeMatches,
      totalPredictions,
      heldChatCount,
      removedChatCount,
      simulator,
      provider,
      aiUsage,
      matches,
      recentAudit,
    ] = await Promise.all([
      User.countDocuments(),
      Match.countDocuments({ status: 'live' }),
      Prediction.countDocuments(),
      ChatMessage.countDocuments({ moderationStatus: 'held' }),
      ChatMessage.countDocuments({ moderationStatus: { $in: ['rejected', 'removed'] } }),
      controlSimulator('status'),
      getProviderStatus(),
      getAIUsageSummary(),
      Match.find().sort({ sourceType: 1, updatedAt: -1 }).limit(30),
      AdminAuditLog.find().sort({ createdAt: -1 }).limit(20).lean(),
    ]);

    res.status(200).json({
      stats: {
        totalUsers,
        activeMatches,
        connectedWsClients: subscriptionManager.getTotalCount(),
        totalPredictions,
        heldChatCount,
        removedChatCount,
        databaseReady: isDatabaseReady(),
        redisReady: isRedisReady(),
      },
      simulator,
      provider,
      aiUsage: { ...aiUsage, commentaryQueue: getCommentaryQueueStats() },
      matches: matches.map(toMatchDTO),
      recentAudit,
    });
  } catch (err) {
    next(err);
  }
}

export async function listModerationQueue(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const docs = await ChatMessage.find({
      moderationStatus: { $in: ['held', 'rejected', 'approved'] },
    })
      .sort({ timestamp: -1 })
      .limit(80)
      .lean();

    res.status(200).json({
      messages: docs.map((d) => toChatDTO(d as unknown as Parameters<typeof toChatDTO>[0])),
    });
  } catch (err) {
    next(err);
  }
}

export async function moderateChatAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const messageId = String(req.params.messageId);
    const { action, reason } = req.body as { action: 'approve' | 'remove'; reason?: string };

    const msg = await ChatMessage.findById(messageId);
    if (!msg) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Chat message not found');

    if (action === 'approve') {
      msg.moderationStatus = 'approved';
      msg.moderationReason = reason || 'Approved by admin';
      msg.moderatedBy = req.user!.email;
      await msg.save();
      const dto = toChatDTO(msg);
      broadcastToMatch(msg.matchId, { type: 'chat', eventId: dto.id, matchId: msg.matchId, data: dto });
    } else {
      msg.moderationStatus = 'removed';
      msg.moderationReason = reason || 'Removed by admin';
      msg.moderatedBy = req.user!.email;
      msg.deletedAt = new Date();
      await msg.save();
      broadcastToMatch(msg.matchId, {
        type: 'chat_removed',
        eventId: `rm-${msg.id}-${Date.now()}`,
        matchId: msg.matchId,
        data: { messageId: String(msg._id) },
      });
    }

    await AdminAuditLog.create({
      adminUserId: req.user!.id,
      adminEmail: req.user!.email,
      action: `chat_${action}`,
      targetType: 'chat_message',
      targetId: messageId,
      metadata: { reason, matchId: msg.matchId },
    });

    res.status(200).json({ message: toChatDTO(msg) });
  } catch (err) {
    next(err);
  }
}

export async function muteUserAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = String(req.params.userId);
    const { muted, durationMinutes, reason } = req.body as {
      muted: boolean;
      durationMinutes?: number;
      reason?: string;
    };

    const user = await User.findById(userId);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    user.isMuted = muted;
    user.mutedUntil = muted && durationMinutes ? new Date(Date.now() + durationMinutes * 60_000) : null;
    user.muteReason = muted ? reason || 'Muted by administrator' : null;
    await user.save();

    await AdminAuditLog.create({
      adminUserId: req.user!.id,
      adminEmail: req.user!.email,
      action: muted ? 'user_muted' : 'user_unmuted',
      targetType: 'user',
      targetId: userId,
      metadata: { durationMinutes, reason },
    });

    res.status(200).json({
      userId,
      isMuted: user.isMuted,
      mutedUntil: user.mutedUntil?.toISOString() ?? null,
    });
  } catch (err) {
    next(err);
  }
}

export async function triggerProviderSync(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await syncRealMatches();
    await AdminAuditLog.create({
      adminUserId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'provider_manual_sync',
      targetType: 'provider',
      targetId: 'cricketdata',
      metadata: result,
    });
    res.status(200).json({ result });
  } catch (err) {
    next(err);
  }
}

export async function toggleMatchEnabled(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId });
    if (!match) throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    match.isEnabled = !match.isEnabled;
    await match.save();

    await AdminAuditLog.create({
      adminUserId: req.user!.id,
      adminEmail: req.user!.email,
      action: match.isEnabled ? 'match_enabled' : 'match_disabled',
      targetType: 'match',
      targetId: matchId,
    });
    res.status(200).json({ matchId, isEnabled: match.isEnabled });
  } catch (err) {
    next(err);
  }
}

export async function createMatchVideoAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const input = req.body as CreateMatchVideoInput;
    const video = await addAdminMatchVideo(matchId, input, req.user!.email);

    await AdminAuditLog.create({
      adminUserId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'match_video_added',
      targetType: 'match',
      targetId: matchId,
      metadata: {
        videoId: video.id,
        broadcasterName: video.broadcasterName,
        videoType: video.videoType,
        embedAuthorized: video.embedAuthorized,
      },
    }).catch(() => undefined);

    res.status(201).json({ video });
  } catch (err) {
    next(err);
  }
}

export async function deleteMatchVideoAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const videoId = String(req.params.videoId);
    const deleted = await removeAdminMatchVideo(matchId, videoId);
    if (!deleted) {
      throw new AppError(404, 'VIDEO_NOT_FOUND', 'Match video record not found');
    }

    await AdminAuditLog.create({
      adminUserId: req.user!.id,
      adminEmail: req.user!.email,
      action: 'match_video_removed',
      targetType: 'match',
      targetId: matchId,
      metadata: { videoId },
    }).catch(() => undefined);

    res.status(200).json({ deleted: true, videoId });
  } catch (err) {
    next(err);
  }
}
