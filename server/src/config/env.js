import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..', '..');

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 5000),
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  JWT_SECRET: process.env.JWT_SECRET || 'chatapp-offline-local-dev-secret-key',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  STORAGE_MODE: (process.env.STORAGE_MODE || 'auto').toLowerCase(),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/chatapp',
  DATA_FILE: process.env.DATA_FILE
    ? path.resolve(serverRoot, process.env.DATA_FILE)
    : path.join(serverRoot, 'data', 'chatapp-db.json'),
};
