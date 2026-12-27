import type { Request, Response, NextFunction } from 'express';
import { Ball } from '../models/Ball.js';
import { Commentary } from '../models/Commentary.js';
import { Match } from '../models/Match.js';
import { AppError } from '../utils/errors.js';
import { toBallDTO, toCommentaryDTO, toMatchDTO } from '../utils/mappers.js';
import { getMatchAnalytics, getMatchScorecard } from '../services/cricket/scorecard.service.js';
import { getVerifiedMatchVideos } from '../services/cricket/video.service.js';
import { getMatchInsights } from '../services/ai/summary.service.js';
import { controlSimulator } from '../services/simulator/simulator.service.js';
import { DEMO_MATCH_ID } from '../services/simulator/matchScript.js';
import { AdminAuditLog } from '../models/AdminAuditLog.js';
import { getProviderStatus } from '../services/cricket/providers/providerSync.service.js';
import { subscriptionManager } from '../services/websocket/subscriptionManager.js';

export async function listMatches(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const format = typeof req.query.format === 'string' ? req.query.format.trim().toLowerCase() : '';
    const source = typeof req.query.source === 'string' ? req.query.source.trim().toLowerCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '20'), 10) || 20));

    const filter: Record<string, unknown> = { isEnabled: { $ne: false } };
    if (status && ['upcoming', 'live', 'completed', 'abandoned'].includes(status)) {
      filter.status = status;
    }
    if (format && ['t20', 'odi', 'test', 't10', 'other'].includes(format)) {
      filter.format = format;
    }
    if (source === 'demo' || source === 'real') {
      filter.sourceType = source;
    }
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const rx = new RegExp(safe, 'i');
      filter.$or = [
        { title: rx },
        { series: rx },
        { venue: rx },
        { 'teams.name': rx },
        { 'teams.shortName': rx },
      ];
    }

    const total = await Match.countDocuments(filter);
    const docs = await Match.find(filter)
      .sort({ sourceType: 1, status: 1, startTime: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    // Prioritize real live matches first; keep demo match clearly separate and accessible
    const matches = docs.map(toMatchDTO).sort((a, b) => {
      if (a.sourceType === 'real' && a.status === 'live' && !(b.sourceType === 'real' && b.status === 'live')) return -1;
      if (b.sourceType === 'real' && b.status === 'live' && !(a.sourceType === 'real' && a.status === 'live')) return 1;
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (b.status === 'live' && a.status !== 'live') return 1;
      if (a.status === 'upcoming' && b.status === 'completed') return -1;
      if (b.status === 'upcoming' && a.status === 'completed') return 1;
      return 0;
    });

    const providerStatus = await getProviderStatus();

    res.status(200).json({
      matches,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
      provider: {
        name: providerStatus.provider,
        configured: providerStatus.configured,
        status: providerStatus.status,
        note: providerStatus.note,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatch(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const doc = await Match.findOne({ matchId });
    if (!doc) {
      throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
    }
    const dto = toMatchDTO(doc);
    res.status(200).json({
      match: dto,
      viewers: subscriptionManager.getMatchViewerCount(matchId),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMatchBalls(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const exists = await Match.exists({ matchId });
    if (!exists) {
      throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
    }
    const sinceRaw = Number.parseInt(String(req.query.since ?? '0'), 10);
    const since = Number.isFinite(sinceRaw) && sinceRaw >= 0 ? sinceRaw : 0;
    const limitRaw = Number.parseInt(String(req.query.limit ?? '1000'), 10);
    const limit = Math.min(2000, Math.max(1, Number.isFinite(limitRaw) ? limitRaw : 1000));

    const docs = await Ball.find({ matchId, seq: { $gt: since } })
      .sort({ seq: 1 })
      .limit(limit)
      .lean();

    const balls = docs.map((d) => toBallDTO(d as unknown as Parameters<typeof toBallDTO>[0]));
    res.status(200).json({ balls });
  } catch (err) {
    next(err);
  }
}

export async function getScorecard(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const scorecard = await getMatchScorecard(String(req.params.id));
    res.status(200).json({ scorecard });
  } catch (err) {
    next(err);
  }
}

export async function getMatchVideos(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const region = typeof req.query.region === 'string' ? req.query.region : undefined;
    const payload = await getVerifiedMatchVideos(matchId, region);
    res.status(200).json(payload);
  } catch (err) {
    next(err);
  }
}

export async function getAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const analytics = await getMatchAnalytics(String(req.params.id));
    res.status(200).json({ analytics });
  } catch (err) {
    next(err);
  }
}

export async function getCommentary(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const match = await Match.findOne({ matchId }).select('currentCycle').lean<{ currentCycle: number } | null>();
    if (!match) {
      throw new AppError(404, 'MATCH_NOT_FOUND', `Match '${matchId}' not found`);
    }
    const filterParam = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const beforeSeq = Number.parseInt(String(req.query.beforeSeq || '0'), 10);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || '40'), 10) || 40));

    const query: Record<string, unknown> = { matchId, cycle: match.currentCycle };
    if (Number.isFinite(beforeSeq) && beforeSeq > 0) {
      query.ballSeq = { $lt: beforeSeq };
    }
    if (filterParam === 'boundaries') query.isBoundary = true;
    else if (filterParam === 'wickets') query.isWicket = true;
    else if (filterParam === 'extras') query.isExtra = true;

    const docs = await Commentary.find(query).sort({ ballSeq: -1 }).limit(limit).lean();
    const commentary = docs.map((d) =>
      toCommentaryDTO(d as unknown as Parameters<typeof toCommentaryDTO>[0])
    );
    res.status(200).json({ commentary });
  } catch (err) {
    next(err);
  }
}

export async function getInsights(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const insights = await getMatchInsights(String(req.params.id));
    res.status(200).json({ insights });
  } catch (err) {
    next(err);
  }
}

export async function simulateMatch(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const matchId = String(req.params.id);
    if (matchId !== DEMO_MATCH_ID) {
      throw new AppError(400, 'NOT_DEMO_MATCH', 'Simulator controls are only supported for match "demo"');
    }
    const { action, intervalMs } = req.body as {
      action: 'start' | 'pause' | 'resume' | 'status';
      intervalMs?: number;
    };
    const status = await controlSimulator(action, intervalMs);

    if (action !== 'status' && req.user) {
      await AdminAuditLog.create({
        adminUserId: req.user.id,
        adminEmail: req.user.email,
        action: `simulator_${action}`,
        targetType: 'match',
        targetId: matchId,
        metadata: { intervalMs },
      }).catch(() => undefined);
    }

    res.status(200).json({ simulator: status });
  } catch (err) {
    next(err);
  }
}
