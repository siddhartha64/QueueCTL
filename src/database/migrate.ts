import { migrate } from 'drizzle-orm/mysql2/migrator';
import { database } from './connection';
import dotenv from 'dotenv';

dotenv.config();

async function runMigrations() {
  try {
    console.log('🚀 Starting database migrations...');
    
    await migrate(database, { migrationsFolder: './drizzle' });
    
    console.log('✅ Migrations completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

runMigrations();

