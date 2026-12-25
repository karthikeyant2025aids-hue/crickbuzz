import { Router } from 'express';
import { loginSchema, signupSchema } from '@krikbuzz/shared';
import * as authCtrl from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimit.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';

export const authRoutes = Router();

authRoutes.post('/signup', authLimiter, validateBody(signupSchema), authCtrl.signup);
authRoutes.post('/login', authLimiter, validateBody(loginSchema), authCtrl.login);
authRoutes.get('/me', requireAuth, authCtrl.getMe);
authRoutes.post('/logout', requireAuth, authCtrl.logout);
