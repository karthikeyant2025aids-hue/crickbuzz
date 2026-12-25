import { Router } from 'express';
import * as notifCtrl from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const notificationRoutes = Router();

notificationRoutes.use(requireAuth);
notificationRoutes.get('/', notifCtrl.listNotifications);
notificationRoutes.patch('/read-all', notifCtrl.markAllNotificationsRead);
notificationRoutes.patch('/:id/read', notifCtrl.markNotificationRead);
