
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),

  // Database
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USERNAME: z.string().min(1),
  DB_PASSWORD: z.string(),
  DB_DATABASE: z.string().min(1),
  DB_SSL: z.enum(['true', 'false']).default('false'),

  // Frontend
  FRONTEND_URL: z.string().url(),

  // JWT Authentication
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('24h'),

  // Resend Email API
  RESEND_API_KEY: z.string().min(1),

  EMAIL_FROM: z.string().trim().superRefine((value, context) => {
    const angleAddress = value.match(/<([^<>]+)>\s*$/);
    const address = angleAddress ? angleAddress[1] : value;

    if (!z.string().email().safeParse(address).success) {
      context.addIssue({
        code: 'custom',
        message: 'Must contain a valid sender email address',
      });
    }
  }),

  // Admin
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(16).optional(),
  ADMIN_NAME: z.string().default('System Admin'),

}).superRefine((env, context) => {

  if (env.NODE_ENV !== 'production') {
    return;
  }

  // Production validation
  if (!env.DB_PASSWORD) {
    context.addIssue({
      code: 'custom',
      path: ['DB_PASSWORD'],
      message: 'Required in production',
    });
  }

  if (env.DB_SSL !== 'true') {
    context.addIssue({
      code: 'custom',
      path: ['DB_SSL'],
      message: 'Must be enabled in production',
    });
  }

  if (!env.ADMIN_EMAIL) {
    context.addIssue({
      code: 'custom',
      path: ['ADMIN_EMAIL'],
      message: 'Required in production',
    });
  }

  if (!env.FRONTEND_URL.startsWith('https://')) {
    context.addIssue({
      code: 'custom',
      path: ['FRONTEND_URL'],
      message: 'Must use HTTPS in production',
    });
  }

  // Check required production values
  const requiredValues: Record<string, string | undefined> = {
    DB_HOST: env.DB_HOST,
    DB_USERNAME: env.DB_USERNAME,
    DB_PASSWORD: env.DB_PASSWORD,
    DB_DATABASE: env.DB_DATABASE,
    JWT_SECRET: env.JWT_SECRET,
    FRONTEND_URL: env.FRONTEND_URL,
    RESEND_API_KEY: env.RESEND_API_KEY,
    EMAIL_FROM: env.EMAIL_FROM,
    ADMIN_EMAIL: env.ADMIN_EMAIL,
  };

  const placeholders = Object.entries(requiredValues)
    .filter(([, value]) => !value || /your-|replace-with/i.test(value))
    .map(([name]) => name);

  if (placeholders.length > 0) {
    context.addIssue({
      code: 'custom',
      message: `Production environment contains placeholder values: ${placeholders.join(', ')}`,
    });
  }
});

// Validate environment variables
const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Invalid environment variables:', _env.error.format());
  throw new Error('Environment validation failed');
}

// Export application configuration
export const config = {
  env: _env.data.NODE_ENV,
  isDev: _env.data.NODE_ENV === 'development',
  isProd: _env.data.NODE_ENV === 'production',
  isTest: _env.data.NODE_ENV === 'test',

  port: _env.data.PORT,

  frontendUrl: _env.data.FRONTEND_URL,

  db: {
    host: _env.data.DB_HOST,
    port: _env.data.DB_PORT,
    username: _env.data.DB_USERNAME,
    password: _env.data.DB_PASSWORD,
    database: _env.data.DB_DATABASE,
    ssl: _env.data.DB_SSL === 'true',
  },

  jwt: {
    secret: _env.data.JWT_SECRET,
    expiresIn: _env.data.JWT_EXPIRES_IN,
  },

  // Resend Email Configuration
  email: {
    apiKey: _env.data.RESEND_API_KEY,
    from: _env.data.EMAIL_FROM,
  },

  admin: {
    email: _env.data.ADMIN_EMAIL,
    password: _env.data.ADMIN_PASSWORD,
    name: _env.data.ADMIN_NAME,
  },
};
