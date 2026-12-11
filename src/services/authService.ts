import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { UnauthorizedError, ConflictError, ValidationError } from '../utils/errors';
import {
    sendAdminAccountCreatedEmail,
    sendPasswordChangedEmail,
    sendPasswordResetEmail,
    sendVerificationEmail,
} from './emailService';
import { createAuthToken, hashAuthToken } from '../utils/authTokens';
import { createLogger } from '../utils/logger';
import { isConfiguredAdminEmail } from '../utils/adminBootstrap';

const logger = createLogger('AuthService');

export class AuthService {
    static async register(data: any) {
        const userRepository = AppDataSource.getRepository(User);
        
        const existing = await userRepository.findOne({ where: { email: data.email } });
        if (existing) throw new ConflictError('Email already in use');

        const hashedPassword = await bcrypt.hash(data.password, 12);
        const verification = createAuthToken();
        const isBootstrapAdmin = isConfiguredAdminEmail(data.email);
        
        const newUser = userRepository.create({
            name: data.name,
            email: data.email,
            password: hashedPassword,
            gender: data.gender,
            phoneNumber: data.phoneNumber,
            role: isBootstrapAdmin ? 'admin' : 'user',
            isActive: true,
            isVerified: false,
            verificationToken: verification.tokenHash,
            verificationTokenExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });

        await userRepository.save(newUser);
        await sendVerificationEmail(newUser.email, verification.token);
        if (isBootstrapAdmin) {
            try {
                await sendAdminAccountCreatedEmail(newUser.email, newUser.name);
            } catch {
                logger.warn('Admin account registered but notification email could not be sent', {
                    userId: newUser.id,
                });
            }
        }
        return { message: 'Registration successful. Please verify your email before logging in.' };
    }

    static async login(email: string, password: string) {
        const userRepository = AppDataSource.getRepository(User);
        const user = await userRepository.findOne({ where: { email } });

        if (!user) throw new UnauthorizedError('Invalid email or password');
        if (!user.isActive) throw new UnauthorizedError('Account is disabled');
        if (!user.isVerified) throw new UnauthorizedError('Please verify your email before logging in');

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) throw new UnauthorizedError('Invalid email or password');

        const token = jwt.sign(
            { id: user.id, role: user.role }, 
            config.jwt.secret as string, 
            { expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'] }
        );

        return {
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive,
                createdAt: user.createdAt
            }
        };
    }

    static async forgotPassword(email: string) {
        const userRepository = AppDataSource.getRepository(User);
        const user = await userRepository.findOne({ where: { email } });

        const message = 'If an eligible account exists, this request is being processed.';
        if (!user || !user.isVerified) return { message };

        const reset = createAuthToken();
        user.resetPasswordToken = reset.tokenHash;
        user.resetPasswordExpiry = new Date(Date.now() + 60 * 60 * 1000);
        
        await userRepository.save(user);

        try {
            await sendPasswordResetEmail(user.email, reset.token);
        } catch {
            logger.warn('Password reset email could not be sent', { userId: user.id });
            return { message };
        }

        return { message };
    }

    static async resetPassword(token: string, newPassword: string) {
        const userRepository = AppDataSource.getRepository(User);
        const user = await userRepository.findOne({
            where: { resetPasswordToken: hashAuthToken(token) },
        });

        if (!user) throw new ValidationError('Invalid or expired reset token');
        if (!user.resetPasswordExpiry || user.resetPasswordExpiry < new Date()) {
            throw new ValidationError('Reset token has expired');
        }

        user.password = await bcrypt.hash(newPassword, 12);
        user.resetPasswordToken = null;
        user.resetPasswordExpiry = null;
        
        await userRepository.save(user);
        try {
            await sendPasswordChangedEmail(user.email, user.name);
        } catch {
            logger.warn('Password changed but notification email could not be sent', {
                userId: user.id,
            });
        }
        return { message: 'Password reset successful. You can now log in.' };
    }
}
