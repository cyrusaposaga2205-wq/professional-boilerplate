
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from '../config/env';

const allowedDevOrigins = [
  'http://localhost:4200',
  'http://localhost:3000',
];

const allowedProdOrigins = [
  config.frontendUrl.replace(/\/$/, ''),
  'https://auth-frontend-beige.vercel.app',
].filter(Boolean);

const normalizeOrigin = (origin: string) => origin.replace(/\/$/, '');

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

    if (allowedDevOrigins.includes(origin)) {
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
