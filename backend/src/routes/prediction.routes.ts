import { Router } from 'express';
import * as predCtrl from '../controllers/prediction.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const predictionRoutes = Router();

predictionRoutes.get('/predictions/me', requireAuth, predCtrl.getMyPredictions);
predictionRoutes.get('/leaderboard', predCtrl.getGlobalLeaderboardHandler);
