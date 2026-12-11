
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env';

const normalizeOrigin = (origin: string) => origin.trim().replace(/\/$/, '');

const configuredOrigins = [config.frontendUrl, config.frontendUrls]
  .filter((value): value is string => Boolean(value))
  .flatMap((value) => value.split(','))
  .map(normalizeOrigin)
  .filter((value) => value.length > 0);

const allowedProdOrigins = [
  ...configuredOrigins,
  'https://auth-frontend-beige.vercel.app',
];

const isLocalDevelopmentOrigin = (origin: string) => {
  try {
    const url = new URL(origin);
    return url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
};

export const helmetMiddleware = helmet();

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Allow requests without an origin (Postman, curl, etc.)
    if (!origin) {
      return callback(null, true);
    }

    if (config.env === 'production') {
      if (allowedProdOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }

      return callback(
        new Error(`Origin not allowed by CORS: ${origin}`)
      );
    }

    if (
      configuredOrigins.includes(normalizeOrigin(origin)) ||
      isLocalDevelopmentOrigin(origin)
    ) {
      return callback(null, true);
    }

    return callback(
      new Error(`Origin not allowed by CORS: ${origin}`)
    );
  },

  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
  ],
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many requests, please try again later.',
  },
});
