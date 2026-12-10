import { Router } from 'express';
import { authorizeTaskAttachment, TaskController, upload } from '../controllers/taskController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createTaskSchema, taskIdParamSchema, updateTaskSchema } from '../dto/task.dto';

const router = Router();
router.use(authenticate);

router.get('/', TaskController.getAllTasks);
router.get('/search', TaskController.search); // 👈 ADDED THIS LINE
router.get('/assignees', TaskController.getAssignableUsers);
router.post('/', validate(createTaskSchema), TaskController.createTask);
router.patch('/:id', validate(taskIdParamSchema, 'params'), validate(updateTaskSchema), TaskController.updateTask);
router.post('/:id/upload', validate(taskIdParamSchema, 'params'), authorizeTaskAttachment, upload.single('file'), TaskController.uploadAttachment);
router.get('/:id/attachment', validate(taskIdParamSchema, 'params'), TaskController.downloadAttachment);
router.delete('/:id', validate(taskIdParamSchema, 'params'), TaskController.deleteTask);

export default router;
