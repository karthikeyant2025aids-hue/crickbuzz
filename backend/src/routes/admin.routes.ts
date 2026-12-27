import { Router } from 'express';
import {
  adminModerateChatSchema,
  adminMuteUserSchema,
  createMatchVideoSchema,
} from '@krikbuzz/shared';
import * as adminCtrl from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';

export const adminRoutes = Router();

adminRoutes.use(requireAuth, requireRole('admin'));
adminRoutes.get('/overview', adminCtrl.getAdminOverview);
adminRoutes.get('/chat', adminCtrl.listModerationQueue);
adminRoutes.patch('/chat/:messageId', validateBody(adminModerateChatSchema), adminCtrl.moderateChatAdmin);
adminRoutes.post('/users/:userId/mute', validateBody(adminMuteUserSchema), adminCtrl.muteUserAdmin);
adminRoutes.post('/provider/sync', adminCtrl.triggerProviderSync);
adminRoutes.patch('/matches/:id/toggle', adminCtrl.toggleMatchEnabled);
adminRoutes.post(
  '/matches/:id/videos',
  validateBody(createMatchVideoSchema),
  adminCtrl.createMatchVideoAdmin
);
adminRoutes.delete('/matches/:id/videos/:videoId', adminCtrl.deleteMatchVideoAdmin);
