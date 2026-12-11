import { Request, Response } from 'express';
import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';
import { asyncHandler } from '../utils/asyncHandler';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors';
import bcrypt from 'bcrypt';

export class UserController {
    static getAllUsers = asyncHandler(async (req: Request, res: Response) => {
        const userRepository = AppDataSource.getRepository(User);
        const users = await userRepository.find({ order: { createdAt: 'DESC' } });
        
        const safeUsers = users.map(user => ({
            id: user.id, name: user.name, email: user.email,
            role: user.role, isActive: user.isActive, createdAt: user.createdAt,
            gender: user.gender, phoneNumber: user.phoneNumber,
            bio: user.bio, statusMessage: user.statusMessage,
        }));
        res.status(200).json({ success: true, data: safeUsers });
    });

    static createUser = asyncHandler(async (req: Request, res: Response) => {
        const userRepository = AppDataSource.getRepository(User);
        const name = String(req.body.name).trim();
        const email = String(req.body.email).trim().toLowerCase();
        const password = req.body.password as string;

        const existingUser = await userRepository.findOne({ where: { email } });
        if (existingUser) {
            throw new ConflictError('A user with this email already exists');
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = userRepository.create({
            name,
            email,
            password: hashedPassword,
            role: 'user',
            isActive: true,
            isVerified: true,
        });
        const savedUser = await userRepository.save(user);

        res.status(201).json({
            success: true,
            data: {
                id: savedUser.id,
                name: savedUser.name,
                email: savedUser.email,
                role: savedUser.role,
                isActive: savedUser.isActive,
                createdAt: savedUser.createdAt,
            },
            message: 'User created successfully',
        });
    });

    static promoteUser = asyncHandler(async (req: Request, res: Response) => {
        const userRepository = AppDataSource.getRepository(User);
        const userId = parseInt(req.params.id as string, 10); 
        const user = await userRepository.findOne({ where: { id: userId } });
        
        if (!user) throw new NotFoundError('User', userId);
        if (user.role === 'admin') throw new ValidationError('User is already an admin');

        user.role = 'admin';
        await userRepository.save(user);

        const { password, ...safeUser } = user;
        res.status(200).json({ success: true, data: safeUser, message: 'User promoted to admin' });
    });

    // 👇 NEW: Demote User Route
    static demoteUser = asyncHandler(async (req: Request, res: Response) => {
        const userRepository = AppDataSource.getRepository(User);
        const userId = parseInt(req.params.id as string, 10); 
        const user = await userRepository.findOne({ where: { id: userId } });
        
        if (!user) throw new NotFoundError('User', userId);
        if (user.role === 'user') throw new ValidationError('User is already a regular user');

        // Prevent demoting the last admin
        const adminCount = await userRepository.count({ where: { role: 'admin' } });
        if (adminCount <= 1) throw new ValidationError('Cannot demote the last administrator');

        user.role = 'user';
        await userRepository.save(user);

        const { password, ...safeUser } = user;
        res.status(200).json({ success: true, data: safeUser, message: 'User demoted to regular user' });
    });

    static updateUserStatus = asyncHandler(async (req: Request, res: Response) => {
        const userRepository = AppDataSource.getRepository(User);
        const { disabled } = req.body;
        const userId = parseInt(req.params.id as string, 10); 
        const user = await userRepository.findOne({ where: { id: userId } });
        
        if (!user) throw new NotFoundError('User', userId);
        if (user.role === 'admin') throw new ValidationError('Cannot disable an admin account');

        user.isActive = !disabled;
        await userRepository.save(user);

        const { password, ...safeUser } = user;
        res.status(200).json({ success: true, data: safeUser });
    });
}
