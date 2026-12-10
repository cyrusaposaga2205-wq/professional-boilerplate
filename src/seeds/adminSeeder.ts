import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';
import bcrypt from 'bcrypt';
import { config } from '../config/env';
import { sendAdminAccountCreatedEmail } from '../services/emailService';
import { createLogger } from '../utils/logger';

const logger = createLogger('AdminSeeder');

export const seedAdmin = async () => {
    // This will now work because we added password to config.admin
    const { email, password, name } = config.admin; 
    
    if (!email || !password) return;

    const userRepository = AppDataSource.getRepository(User);
    
    // Check if the admin already exists
    const existingAdmin = await userRepository.findOne({ where: { email } });
    
    if (existingAdmin) {
        if (existingAdmin.role !== 'admin') {
            throw new Error('Configured ADMIN_EMAIL belongs to a non-admin account');
        }
        // Admin already exists, do nothing and let the server start normally
        return;
    }

    // Create the admin
    const admin = userRepository.create({
        name: name || 'System Admin',
        email,
        password: await bcrypt.hash(password, 12),
        role: 'admin',
        isActive: true,
        isVerified: true,
    });

    await userRepository.save(admin);
    
    try {
        await sendAdminAccountCreatedEmail(admin.email, admin.name);
        logger.info('Admin account created successfully', { email: admin.email });
    } catch (error) {
        logger.warn('Admin account created but notification email could not be sent', {
            userId: admin.id,
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
};