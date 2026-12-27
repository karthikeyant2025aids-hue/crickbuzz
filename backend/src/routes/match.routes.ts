import { Router } from 'express';
import {
  askMatchSchema,
  createChatSchema,
  createPredictionSchema,
  createReactionSchema,
  simulateActionSchema,
} from '@krikbuzz/shared';
import * as matchCtrl from '../controllers/match.controller.js';
import * as predCtrl from '../controllers/prediction.controller.js';
import * as chatCtrl from '../controllers/chat.controller.js';
import * as aiCtrl from '../controllers/ai.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';

export const matchRoutes = Router();

// Public discovery & live match data
matchRoutes.get('/', matchCtrl.listMatches);
matchRoutes.get('/:id', matchCtrl.getMatch);
matchRoutes.get('/:id/balls', matchCtrl.getMatchBalls);
matchRoutes.get('/:id/scorecard', matchCtrl.getScorecard);
matchRoutes.get('/:id/videos', matchCtrl.getMatchVideos);
matchRoutes.get('/:id/analytics', matchCtrl.getAnalytics);
matchRoutes.get('/:id/commentary', matchCtrl.getCommentary);
matchRoutes.get('/:id/insights', matchCtrl.getInsights);

// Prediction Arena
matchRoutes.post(
  '/:id/predictions',
  requireAuth,
  validateBody(createPredictionSchema),
  predCtrl.createPrediction
);
matchRoutes.get('/:id/leaderboard', predCtrl.getMatchLeaderboardHandler);

// Fan Zone Chat & Reactions
matchRoutes.get('/:id/chat', chatCtrl.getMatchChat);
matchRoutes.post(
  '/:id/chat',
  requireAuth,
  validateBody(createChatSchema),
  chatCtrl.postMatchChat
);
matchRoutes.post(
  '/:id/reactions',
  requireAuth,
  validateBody(createReactionSchema),
  chatCtrl.postReaction
);

// Ask the Match AI Assistant (guests allowed with IP rate limit, auth preferred)
matchRoutes.post('/:id/ask', optionalAuth, validateBody(askMatchSchema), aiCtrl.askMatch);

// Admin-only simulator controls
matchRoutes.post(
  '/:id/simulate',
  requireAuth,
  requireRole('admin'),
  validateBody(simulateActionSchema),
  matchCtrl.simulateMatch
);
