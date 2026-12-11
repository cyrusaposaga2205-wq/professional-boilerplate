import { Router } from 'express';
import { ProfileController } from '../controllers/profileController';
import { updateProfileSchema } from '../dto/user.dto';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

export const profileRoutes = Router();

profileRoutes.use(authenticate);
profileRoutes.get('/directory', ProfileController.directory);
profileRoutes.get('/me', ProfileController.myProfile);
profileRoutes.patch('/me', validate(updateProfileSchema), ProfileController.updateMyProfile);
profileRoutes.get('/:id', ProfileController.profileById);
