import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { authenticate } from '../middleware/auth';
import { requireAdmin } from '../middleware/role';
import { validate } from '../middleware/validate';
import { createUserSchema } from '../dto/user.dto';
import { updateProfileSchema } from '../dto/user.dto';
import { ProfileController } from '../controllers/profileController';

const router = Router();
router.use(authenticate, requireAdmin);

router.get('/', UserController.getAllUsers);
router.post('/create', validate(createUserSchema), UserController.createUser);
router.patch('/:id/promote', UserController.promoteUser);
router.patch('/:id/demote', UserController.demoteUser); // 👈 ADD THIS
router.patch('/:id/status', UserController.updateUserStatus);
router.patch('/:id/profile', validate(updateProfileSchema), ProfileController.updateUserProfile);

export default router;
