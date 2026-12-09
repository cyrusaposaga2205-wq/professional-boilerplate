import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { UnauthorizedError } from '../utils/errors';
import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
        return next(new UnauthorizedError('No valid bearer token provided'));
    }

    let decoded: string | jwt.JwtPayload;
    try {
        decoded = jwt.verify(token, config.jwt.secret);
    } catch {
        return next(new UnauthorizedError('Invalid or expired token'));
    }

    if (typeof decoded !== 'object' || typeof decoded.id !== 'number') {
        return next(new UnauthorizedError('Invalid or expired token'));
    }

    const user = await AppDataSource.getRepository(User).findOne({
        where: { id: decoded.id },
    });
    if (!user) return next(new UnauthorizedError('User no longer exists'));
    if (!user.isActive) return next(new UnauthorizedError('Account is disabled'));

    req.user = user;
    next();
};