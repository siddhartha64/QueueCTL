import type { Config } from 'drizzle-kit';
import dotenv from 'dotenv';

dotenv.config();

export default {
  schema: './src/database/schema.ts',
  out: './drizzle',
  driver: 'mysql2',
  dbCredentials: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'queuectl',
    password: process.env.DB_PASSWORD || 'queuectl_pass',
    database: process.env.DB_NAME || 'queuectl_db',
  },
} satisfies Config;