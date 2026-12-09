import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';
import bcrypt from 'bcrypt';
import { config } from '../config/env';

export const seedAdmin = async () => {
    const { email, password } = config.admin;
    if (!email || !password) return;

    const userRepository = AppDataSource.getRepository(User);
    const existingAdmin = await userRepository.findOne({ where: { email } });
    if (existingAdmin) {
        if (existingAdmin.role !== 'admin') {
            throw new Error('Configured ADMIN_EMAIL belongs to a non-admin account');
        }
        return;
    }

    const admin = userRepository.create({
        name: 'System Admin',
        email,
        password: await bcrypt.hash(password, 12),
        role: 'admin',
        isActive: true,
        isVerified: true,
    });

    await userRepository.save(admin);
};