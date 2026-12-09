import dotenv from 'dotenv';
import Joi from 'joi';

dotenv.config();

const envSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),

  // Database - production uses cloud database
  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().default(3306),
  DB_USERNAME: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').when('NODE_ENV', {
    is: 'production',
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().allow('').required(),
  }),
  DB_DATABASE: Joi.string().required(),
  DB_SSL: Joi.boolean().when('NODE_ENV', {
    is: 'production',
    then: Joi.valid(true).required(),
    otherwise: Joi.boolean().default(false),
  }),

  // JWT
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('24h'),

  // Frontend URL for CORS
  FRONTEND_URL: Joi.string().uri().required(),

  // Email delivery
  RESEND_API_KEY: Joi.string().min(1).required(),
  SMTP_HOST: Joi.string().optional(),
  SMTP_PORT: Joi.number().optional(),
  SMTP_USER: Joi.string().optional(),
  SMTP_PASS: Joi.string().optional(),
  EMAIL_FROM: Joi.string()
    .trim()
    .custom((value, helpers) => {
      const angleAddress = value.match(/<([^<>]+)>\s*$/);
      const address = angleAddress ? angleAddress[1] : value;
      if (Joi.string().email().validate(address).error) {
        return helpers.error('string.email');
      }
      return value;
    })
    .required(),
  ADMIN_EMAIL: Joi.string().email().when('NODE_ENV', {
    is: 'production',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
  ADMIN_PASSWORD: Joi.string().min(16).when('NODE_ENV', {
    is: 'production',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
}).unknown();

const { error, value } = envSchema.validate(process.env, {
  abortEarly: false,
});

if (error) {
  throw new Error(`Environment validation failed: ${error.message}`);
}

const env = value as {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_DATABASE: string;
  DB_SSL: boolean;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  FRONTEND_URL: string;
  RESEND_API_KEY: string;
  SMTP_HOST?: string;
  SMTP_PORT?: number;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  EMAIL_FROM: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
};

if (env.NODE_ENV === 'production') {
  const productionValues: Record<string, string | undefined> = {
    DB_HOST: env.DB_HOST,
    DB_USERNAME: env.DB_USERNAME,
    DB_PASSWORD: env.DB_PASSWORD,
    DB_DATABASE: env.DB_DATABASE,
    JWT_SECRET: env.JWT_SECRET,
    FRONTEND_URL: env.FRONTEND_URL,
    RESEND_API_KEY: env.RESEND_API_KEY,
    EMAIL_FROM: env.EMAIL_FROM,
    ADMIN_EMAIL: env.ADMIN_EMAIL,
    ADMIN_PASSWORD: env.ADMIN_PASSWORD,
  };
  const placeholders = Object.entries(productionValues)
    .filter(([, setting]) => !setting || /your-|replace-with/i.test(setting))
    .map(([name]) => name);

  if (placeholders.length > 0) {
    throw new Error(`Production environment contains placeholder values: ${placeholders.join(', ')}`);
  }
  if (!env.FRONTEND_URL.startsWith('https://')) {
    throw new Error('Production FRONTEND_URL must use HTTPS');
  }
}

export const config = {
  env: env.NODE_ENV,
  isDev: env.NODE_ENV === 'development',
  isProd: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  frontendUrl: env.FRONTEND_URL,
  resendApiKey: env.RESEND_API_KEY,
  db: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_DATABASE,
    ssl: env.DB_SSL,
  },
  jwt: {
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
  },
  email: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.EMAIL_FROM,
  },
  admin: {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  },
};