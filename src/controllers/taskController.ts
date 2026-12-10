import { Request, Response } from 'express';
import { AppDataSource } from '../config/data-source';
import { Task } from '../entities/Task';
import { User } from '../entities/User';
import { asyncHandler } from '../utils/asyncHandler';
import { ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../utils/errors';
import { In, Like } from 'typeorm';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

// Configure Multer
const uploadDir = path.join(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(file.originalname).toLowerCase()}`)
});

export const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = ['.jpg', '.jpeg', '.png', '.pdf'];
        if (!allowed.includes(path.extname(file.originalname).toLowerCase())) {
            return cb(new ValidationError('Unsupported attachment type'));
        }
        cb(null, true);
    },
});

export const authorizeTaskAttachment = asyncHandler(async (req, res, next) => {
    const task = await AppDataSource.getRepository(Task).findOne({
        where: { id: Number(req.params.id) },
    });
    if (!task) throw new NotFoundError('Task', String(req.params.id));
    if (req.user?.role !== 'admin'
        && task.assignedToId !== req.user?.id
        && task.createdById !== req.user?.id) {
        throw new ForbiddenError('You can only upload attachments to your own tasks');
    }
    next();
});

export class TaskController {
    static getAssignableUsers = asyncHandler(async (_req: Request, res: Response) => {
        const users = await AppDataSource.getRepository(User).find({
            where: { isActive: true },
            order: { name: 'ASC' },
        });

        res.status(200).json({
            success: true,
            data: users.map(user => ({ id: user.id, name: user.name, role: user.role })),
        });
    });

    static getAllTasks = asyncHandler(async (req: Request, res: Response) => {
        if (!req.user) throw new UnauthorizedError('User not authenticated');

        const taskRepository = AppDataSource.getRepository(Task);
        const isAdmin = req.user.role === 'admin';
        
        let tasks;
        if (isAdmin) {
            tasks = await taskRepository.find({
                relations: { assignedTo: true },
                order: { createdAt: 'DESC' }
            });
        } else {
            tasks = await taskRepository.find({
                where: [
                    { assignedToId: req.user.id },
                    { createdById: req.user.id },
                ],
                relations: { assignedTo: true },
                order: { createdAt: 'DESC' }
            });
        }
        
        const formattedTasks = tasks.map(t => ({
            id: t.id,
            title: t.title,
            description: t.description,
            status: t.status,
            priority: t.priority,
            dueDate: t.dueDate,
            createdAt: t.createdAt,
            assignedToId: t.assignedToId,
            createdById: t.createdById,
            assignedToName: t.assignedTo?.name || 'Unassigned',
            attachmentUrl: t.attachmentUrl
        }));
        
        res.status(200).json({ success: true, data: formattedTasks });
    });

    static createTask = asyncHandler(async (req: Request, res: Response) => {
        if (!req.user) throw new UnauthorizedError('User not authenticated');

        const { title, description, assignedTo, priority, dueDate } = req.body;
        const taskRepository = AppDataSource.getRepository(Task);
        const userRepository = AppDataSource.getRepository(User);

        const isAdmin = req.user.role === 'admin';
        const requestedIds = assignedTo === undefined || assignedTo === null
            ? []
            : Array.isArray(assignedTo) ? assignedTo.map(Number) : [Number(assignedTo)];

        let userIds: number[];
        if (isAdmin) {
            userIds = [...new Set(requestedIds)];
            if (userIds.length === 0) {
                throw new ValidationError('Select at least one user to assign this task to');
            }
        } else {
            if (requestedIds.length > 1) {
                throw new ValidationError('Regular users can assign a task to one user at a time');
            }
            userIds = requestedIds.length ? requestedIds : [req.user.id];
        }

        const users = await userRepository.find({
            where: { id: In(userIds), isActive: true },
        });
        if (users.length !== userIds.length) {
            throw new ValidationError('One or more selected assignees are missing or inactive');
        }

        const formattedDate = dueDate ? new Date(dueDate).toISOString().split('T')[0] : null;
        const createdTasks = [];
        for (const user of users) {
            const task = taskRepository.create({
                title: title.trim(),
                description: description || null,
                priority: priority || 'medium',
                dueDate: formattedDate,
                status: 'todo',
                assignedToId: user.id,
                createdById: req.user.id,
            });
            await taskRepository.save(task);
            createdTasks.push({
                ...task,
                assignedToName: user.name,
                attachmentUrl: null,
            });
        }

        res.status(201).json({ success: true, data: createdTasks });
    });

    static updateTask = asyncHandler(async (req: Request, res: Response) => {
        const taskRepository = AppDataSource.getRepository(Task);
        const task = await taskRepository.findOne({
            where: { id: Number(req.params.id) },
            relations: { assignedTo: true }
        });
        if (!task) throw new NotFoundError('Task', String(req.params.id));
        if (!req.user) throw new UnauthorizedError('User not authenticated');

        const isAdmin = req.user.role === 'admin';
        const isCreator = task.createdById === req.user.id;
        const isAssignee = task.assignedToId === req.user.id;
        const hasTaskEdits = ['title', 'description', 'dueDate', 'assignedTo', 'priority']
            .some(field => Object.prototype.hasOwnProperty.call(req.body, field));

        if (!isAdmin && !isCreator && !(isAssignee && !hasTaskEdits)) {
            throw new ForbiddenError('Only the task creator or an administrator can edit task details');
        }
        if (!isAdmin && Object.prototype.hasOwnProperty.call(req.body, 'assignedTo') && !isCreator) {
            throw new ForbiddenError('Only the task creator or an administrator can reassign tasks');
        }

        if (req.body.title !== undefined) task.title = req.body.title;
        if (req.body.description !== undefined) task.description = req.body.description || null;
        if (req.body.priority !== undefined) task.priority = req.body.priority;
        if (req.body.dueDate !== undefined) {
            task.dueDate = req.body.dueDate
                ? new Date(req.body.dueDate).toISOString().split('T')[0]
                : null;
        }
        if (req.body.status !== undefined) task.status = req.body.status;
        if (req.body.assignedTo !== undefined) {
            const user = await AppDataSource.getRepository(User).findOne({
                where: { id: Number(req.body.assignedTo), isActive: true },
            });
            if (!user) throw new ValidationError('Selected assignee is missing or inactive');
            task.assignedToId = user.id;
        }

        await taskRepository.save(task);

        const updatedTask = await taskRepository.findOne({
            where: { id: task.id },
            relations: { assignedTo: true },
        });
        res.status(200).json({
            success: true,
            data: {
                ...updatedTask,
                assignedToName: updatedTask?.assignedTo?.name || 'Unassigned',
            },
        });
    });

    static uploadAttachment = asyncHandler(async (req: Request, res: Response) => {
        const taskRepository = AppDataSource.getRepository(Task);
        const task = await taskRepository.findOne({ where: { id: parseInt(req.params.id as string, 10) } });

        if (!task) throw new NotFoundError('Task');
        if (!req.file) throw new ValidationError('No file uploaded');
        if (req.user?.role !== 'admin'
            && task.assignedToId !== req.user?.id
            && task.createdById !== req.user?.id) {
            throw new ForbiddenError('You can only upload attachments to your own tasks');
        }

        task.attachmentUrl = `/api/tasks/${task.id}/attachment`;
        await taskRepository.save(task);

        res.status(200).json({ 
            success: true, 
            data: {
                ...task,
                attachmentUrl: task.attachmentUrl
            } 
        });
    });

    static deleteTask = asyncHandler(async (req: Request, res: Response) => {
        const taskRepository = AppDataSource.getRepository(Task);
        
        const task = await taskRepository.findOne({ where: { id: Number(req.params.id) } });
        if (!task) throw new NotFoundError('Task', String(req.params.id));
        if (req.user?.role !== 'admin' && task.createdById !== req.user?.id) {
            throw new ForbiddenError('You can only delete tasks you created');
        }

        await taskRepository.remove(task);
        res.status(200).json({ success: true, message: 'Task deleted' });
    });

    static downloadAttachment = asyncHandler(async (req: Request, res: Response) => {
        const taskRepository = AppDataSource.getRepository(Task);
        const task = await taskRepository.findOne({ where: { id: parseInt(req.params.id as string, 10) } });

        if (!task) throw new NotFoundError('Task');
        if (!task.attachmentUrl) throw new NotFoundError('Attachment');
        if (req.user?.role !== 'admin'
            && task.assignedToId !== req.user?.id
            && task.createdById !== req.user?.id) {
            throw new ForbiddenError('You can only download attachments for your own tasks');
        }

        const filename = path.basename(task.attachmentUrl);
        res.download(path.join(uploadDir, filename), filename);
    });

    static search = asyncHandler(async (req: Request, res: Response) => {
        const query = req.query.q as string;
        if (!query) return res.status(200).json({ success: true, data: { tasks: [], users: [] } });

        const taskRepository = AppDataSource.getRepository(Task);
        const userRepository = AppDataSource.getRepository(User);
        
        const tasks = await taskRepository.find({
            where: req.user?.role === 'admin'
                ? { title: Like(`%${query}%`) }
                : [
                    { title: Like(`%${query}%`), assignedToId: req.user?.id },
                    { title: Like(`%${query}%`), createdById: req.user?.id },
                ],
            relations: { assignedTo: true },
            take: 5
        });
        const users = req.user?.role === 'admin'
            ? await userRepository.find({ where: { name: Like(`%${query}%`) }, take: 5 })
            : [];

        res.status(200).json({ 
            success: true, 
            data: { 
                tasks: tasks.map(t => ({ id: t.id, title: t.title, assignedToName: t.assignedTo?.name })),
                users: users.map(u => ({ id: u.id, name: u.name, email: u.email }))
            } 
        });
    });
}
