import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { authenticate } from '../middleware/auth';
import { requireAdmin } from '../middleware/role';

const router = Router();
router.use(authenticate, requireAdmin);

router.get('/', UserController.getAllUsers);
router.patch('/:id/promote', UserController.promoteUser);
router.patch('/:id/demote', UserController.demoteUser); // 👈 ADD THIS
router.patch('/:id/status', UserController.updateUserStatus);

export default router;