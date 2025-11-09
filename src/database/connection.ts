import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from './schema';
import dotenv from 'dotenv';

dotenv.config();

const poolConnection = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'queuectl',
  password: process.env.DB_PASSWORD || 'queuectl_pass',
  database: process.env.DB_NAME || 'queuectl_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export const database = drizzle(poolConnection, { schema, mode: 'default' });

export const testConnection = async (): Promise<boolean> => {
  try {
    const connection = await poolConnection.getConnection();
    connection.release();
    return true;
  } catch (error) {
    console.error('✗ Database connection failed:', error);
    return false;
  }
};

export const closeConnection = async (): Promise<void> => {
  await poolConnection.end();
};

export { schema };
