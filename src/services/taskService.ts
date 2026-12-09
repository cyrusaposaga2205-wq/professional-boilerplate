import { Request, Response } from 'express';
import { AppDataSource } from '../config/data-source';
import { Task } from '../entities/Task';
import { User } from '../entities/User';
import { asyncHandler } from '../utils/asyncHandler';
import { NotFoundError, UnauthorizedError, ValidationError } from '../utils/errors';
import { Like } from 'typeorm';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Configure Multer for file uploads
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});

export const upload = multer({ storage });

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

    static createTask = asyncHandler(async (req: Request, res: Response) => {
        const { title, description, assignedTo, priority, dueDate } = req.body;
        
        const taskRepository = AppDataSource.getRepository(Task);
        const userRepository = AppDataSource.getRepository(User);
        
        const user = await userRepository.findOne({ where: { id: Number(assignedTo) } });
        if (!user) throw new NotFoundError('User', assignedTo);

        const formattedDate = dueDate ? new Date(dueDate).toISOString().split('T')[0] : null;

        const task = taskRepository.create({
            title, 
            description, 
            priority, 
            dueDate: formattedDate,
            status: 'todo',
            assignedToId: user.id
        } as any);

        await taskRepository.save(task);
        
        res.status(201).json({ 
            success: true, 
            data: {
                ...task,
                assignedToName: user.name,
                attachmentUrl: null
            } 
        });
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

        task.attachmentUrl = `/uploads/${req.file.filename}`;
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

    // 👇 Search Endpoint
    static search = asyncHandler(async (req: Request, res: Response) => {
        const query = req.query.q as string;
        if (!query) return res.status(200).json({ success: true, data: { tasks: [], users: [] } });

        const taskRepository = AppDataSource.getRepository(Task);
        const userRepository = AppDataSource.getRepository(User);
        
        const tasks = await taskRepository.find({
            where: { title: Like(`%${query}%`) },
            relations: { assignedTo: true },
            take: 5
        });

        const users = await userRepository.find({
            where: { name: Like(`%${query}%`) },
            take: 5
        });

        res.status(200).json({ 
            success: true, 
            data: { 
                tasks: tasks.map(t => ({ id: t.id, title: t.title, assignedToName: t.assignedTo?.name })),
                users: users.map(u => ({ id: u.id, name: u.name, email: u.email }))
            } 
        });
    });
}