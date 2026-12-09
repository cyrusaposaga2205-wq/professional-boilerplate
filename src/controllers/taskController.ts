import { Request, Response } from 'express';
import { AppDataSource } from '../config/data-source';
import { Task } from '../entities/Task';
import { User } from '../entities/User';
import { asyncHandler } from '../utils/asyncHandler';
import { ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../utils/errors';
import { Like } from 'typeorm';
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
    if (req.user?.role !== 'admin' && task.assignedToId !== req.user?.id) {
        throw new ForbiddenError('You can only upload attachments to your own tasks');
    }
    next();
});

export class TaskController {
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
                where: { assignedToId: req.user.id },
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
            assignedToName: t.assignedTo?.name || 'Unassigned',
            attachmentUrl: t.attachmentUrl
        }));
        
        res.status(200).json({ success: true, data: formattedTasks });
    });

    // 👇 Updated to handle multiple users
    static createTask = asyncHandler(async (req: Request, res: Response) => {
        const { title, description, assignedTo, priority, dueDate } = req.body;
        
        const taskRepository = AppDataSource.getRepository(Task);
        const userRepository = AppDataSource.getRepository(User);
        
        // Ensure assignedTo is treated as an array
        const userIds = Array.isArray(assignedTo) ? assignedTo : [assignedTo];
        
        const formattedDate = dueDate ? new Date(dueDate).toISOString().split('T')[0] : null;
        const createdTasks = [];

        // Loop through each selected user
        for (const userId of userIds) {
            const user = await userRepository.findOne({ where: { id: Number(userId) } });
            if (!user) continue; // Skip if user not found

            const task = taskRepository.create({
                title, 
                description, 
                priority, 
                dueDate: formattedDate,
                status: 'todo',
                assignedToId: user.id
            } as any);

            await taskRepository.save(task);
            createdTasks.push({ ...task, assignedToName: user.name, attachmentUrl: null });
        }
        
        res.status(201).json({ success: true, data: createdTasks });
    });

    static updateTaskStatus = asyncHandler(async (req: Request, res: Response) => {
        const taskRepository = AppDataSource.getRepository(Task);
        
        const task = await taskRepository.findOne({ 
            where: { id: parseInt(req.params.id as any, 10) },
            relations: { assignedTo: true }
        } as any);
        
        if (!task) throw new NotFoundError('Task', req.params.id as any);

        if (req.user?.role !== 'admin' && task.assignedToId !== req.user?.id) {
            throw new UnauthorizedError('You can only update your own tasks');
        }

        task.status = req.body.status;
        await taskRepository.save(task);
        
        res.status(200).json({ 
            success: true, 
            data: {
                ...task,
                assignedToName: task.assignedTo?.name || 'Unassigned'
            } 
        });
    });

    static uploadAttachment = asyncHandler(async (req: Request, res: Response) => {
        const taskRepository = AppDataSource.getRepository(Task);
        const task = await taskRepository.findOne({ where: { id: parseInt(req.params.id as string, 10) } });

        if (!task) throw new NotFoundError('Task');
        if (!req.file) throw new ValidationError('No file uploaded');
        if (req.user?.role !== 'admin' && task.assignedToId !== req.user?.id) {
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
        
        const task = await taskRepository.findOne({ where: { id: parseInt(req.params.id as any, 10) } });
        if (!task) throw new NotFoundError('Task', req.params.id as any);

        await taskRepository.remove(task);
        res.status(200).json({ success: true, message: 'Task deleted' });
    });

    static downloadAttachment = asyncHandler(async (req: Request, res: Response) => {
        const taskRepository = AppDataSource.getRepository(Task);
        const task = await taskRepository.findOne({ where: { id: parseInt(req.params.id as string, 10) } });

        if (!task) throw new NotFoundError('Task');
        if (!task.attachmentUrl) throw new NotFoundError('Attachment');
        if (req.user?.role !== 'admin' && task.assignedToId !== req.user?.id) {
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
                : { title: Like(`%${query}%`), assignedToId: req.user?.id },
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