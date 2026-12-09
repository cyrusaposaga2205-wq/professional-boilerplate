import { AppDataSource } from '../config/data-source';
import { User } from '../entities/User';
import bcrypt from 'bcrypt';

export const seedUsers = async () => {
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) return;

    const repository = AppDataSource.getRepository(User);
    const existing = await repository.findOne({ where: { email } });
    if (existing) return;

    await repository.save(repository.create({
        name: 'System Admin',
        email,
        password: await bcrypt.hash(password, 12),
        role: 'admin',
        isActive: true,
        isVerified: true,
    }));
};