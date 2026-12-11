import express from 'express';
import { config } from './config/env';
import { AppDataSource } from './config/data-source';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestLoggingMiddleware } from './middleware/requestLogger';
import authRoutes from './routes/authRoutes';
import { verificationRoutes } from './routes/verificationRoutes';
import userRoutes from './routes/userRoutes';
import taskRoutes from './routes/taskRoutes';
import { helmetMiddleware, corsMiddleware, apiLimiter } from './middleware/security';
import { healthRoutes } from './routes/healthRoutes';
import { seedAdmin } from './seeds/adminSeeder';
import { profileRoutes } from './routes/profileRoutes';

const app = express();

// Middleware
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json());
app.use(requestLoggingMiddleware);
app.use('/api/auth', apiLimiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/auth', verificationRoutes);
app.use('/api/admin/users', userRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/health', healthRoutes);

// Error Handling (Must be last)
app.use(notFoundHandler);
app.use(errorHandler);

// Start DB & Server
AppDataSource.initialize().then(async () => {
    console.log('✅ Database connected');
    await AppDataSource.runMigrations();
    await seedAdmin();
    
    app.listen(config.port, '0.0.0.0', () => console.log(`🚀 Server running on port ${config.port}`));
}).catch(err => {
    console.error('❌ Database startup failed', err);
    process.exit(1);
});

export { app };
