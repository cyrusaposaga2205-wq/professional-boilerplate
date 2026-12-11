import { Request, Response } from 'express';
import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';
import { asyncHandler } from '../utils/asyncHandler';
import { NotFoundError, UnauthorizedError, ValidationError } from '../utils/errors';

const profileForViewer = (user: User, viewer: User) => {
    const canSeePrivateDetails = viewer.id === user.id || viewer.role === 'admin';

    return {
        id: user.id,
        name: user.name,
        role: user.role,
        bio: user.bio,
        statusMessage: user.statusMessage,
        createdAt: user.createdAt,
        ...(canSeePrivateDetails && {
            email: user.email,
            gender: user.gender,
            phoneNumber: user.phoneNumber,
        }),
    };
};

const applyProfileUpdates = (user: User, updates: Record<string, unknown>) => {
    if (typeof updates.name === 'string') user.name = updates.name.trim();
    if (updates.gender === null || typeof updates.gender === 'string') {
        user.gender = typeof updates.gender === 'string' ? updates.gender || null : null;
    }
    if (updates.phoneNumber === null || typeof updates.phoneNumber === 'string') {
        user.phoneNumber = typeof updates.phoneNumber === 'string' ? updates.phoneNumber.trim() || null : null;
    }
    if (typeof updates.bio === 'string') user.bio = updates.bio.trim() || null;
    if (typeof updates.statusMessage === 'string') user.statusMessage = updates.statusMessage.trim() || null;
};

export class ProfileController {
    static directory = asyncHandler(async (_req: Request, res: Response) => {
        const users = await AppDataSource.getRepository(User).find({
            select: {
                id: true,
                name: true,
                role: true,
                bio: true,
                statusMessage: true,
                createdAt: true,
            },
            where: { isActive: true, isVerified: true },
            order: { name: 'ASC' },
        });

        res.status(200).json({ success: true, data: users });
    });

    static myProfile = asyncHandler(async (req: Request, res: Response) => {
        if (!req.user) throw new UnauthorizedError('User not authenticated');
        const user = await AppDataSource.getRepository(User).findOne({
            where: { id: req.user.id },
        });
        if (!user) throw new NotFoundError('User', req.user.id);

        res.status(200).json({ success: true, data: profileForViewer(user, req.user) });
    });

    static profileById = asyncHandler(async (req: Request, res: Response) => {
        if (!req.user) throw new UnauthorizedError('User not authenticated');
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1) throw new ValidationError('Invalid user id');

        const user = await AppDataSource.getRepository(User).findOne({ where: { id, isActive: true } });
        if (!user) throw new NotFoundError('User', id);

        res.status(200).json({ success: true, data: profileForViewer(user, req.user) });
    });

    static updateMyProfile = asyncHandler(async (req: Request, res: Response) => {
        if (!req.user) throw new UnauthorizedError('User not authenticated');
        const userRepository = AppDataSource.getRepository(User);
        const user = await userRepository.findOne({ where: { id: req.user.id } });
        if (!user) throw new NotFoundError('User', req.user.id);

        applyProfileUpdates(user, req.body);
        const savedUser = await userRepository.save(user);
        res.status(200).json({
            success: true,
            data: profileForViewer(savedUser, savedUser),
            message: 'Profile updated successfully',
        });
    });

    static updateUserProfile = asyncHandler(async (req: Request, res: Response) => {
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1) throw new ValidationError('Invalid user id');

        const userRepository = AppDataSource.getRepository(User);
        const user = await userRepository.findOne({ where: { id } });
        if (!user) throw new NotFoundError('User', id);

        applyProfileUpdates(user, req.body);
        const savedUser = await userRepository.save(user);
        res.status(200).json({
            success: true,
            data: profileForViewer(savedUser, req.user!),
            message: 'Profile updated successfully',
        });
    });
}
