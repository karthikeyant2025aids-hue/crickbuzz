import { Router } from 'express';
import { favouriteTeamSchema, updateProfileSchema } from '@krikbuzz/shared';
import * as profileCtrl from '../controllers/profile.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';

export const profileRoutes = Router();

profileRoutes.use(requireAuth);
profileRoutes.get('/me', profileCtrl.getMyProfile);
profileRoutes.patch('/me', validateBody(updateProfileSchema), profileCtrl.updateMyProfile);
profileRoutes.get('/me/performance', profileCtrl.getMyPerformance);
profileRoutes.post('/me/favourites', validateBody(favouriteTeamSchema), profileCtrl.addFavouriteTeam);
profileRoutes.delete('/me/favourites/:teamId', profileCtrl.removeFavouriteTeam);
