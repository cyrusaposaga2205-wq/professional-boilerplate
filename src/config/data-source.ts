import 'reflect-metadata';
import path from 'path';
import { DataSource } from 'typeorm';
import { config } from './env';

export const AppDataSource = new DataSource({
  type: 'mysql',
  host: config.db.host,
  port: config.db.port,
  username: config.db.username,
  password: config.db.password,
  database: config.db.database,
  ssl: config.db.ssl ? { rejectUnauthorized: true } : undefined,
  synchronize: false,
  logging: config.isDev ? ['error', 'warn', 'info'] : ['error'],
  entities: [path.join(__dirname, '../entities/*.{ts,js}')],
  migrations: [path.join(__dirname, '../migrations/*.{ts,js}')],
  subscribers: [],
  extra: {
    connectionLimit: config.isProd ? 20 : 5,
  },
});