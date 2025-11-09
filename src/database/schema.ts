import { 
  mysqlTable, 
  varchar, 
  text, 
  int, 
  timestamp, 
  mysqlEnum,
  index,
  bigint
} from 'drizzle-orm/mysql-core';

export const jobStatusEnum = ['pending', 'processing', 'completed', 'failed', 'dead'] as const;

export const jobs = mysqlTable('jobs', {
  id: varchar('id', { length: 36 }).primaryKey(),
  command: text('command').notNull(),
  status: mysqlEnum('status', jobStatusEnum).default('pending').notNull(),
  attempts: int('attempts').default(0).notNull(),
  maxRetries: int('max_retries').default(3).notNull(),
  priority: int('priority').default(0).notNull(),
  timeout: int('timeout').default(30000).notNull(),
  output: text('output'),
  error: text('error'),
  runAt: timestamp('run_at'),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  nextRetryAt: timestamp('next_retry_at'),
  lockedBy: varchar('locked_by', { length: 100 }),
  lockedAt: timestamp('locked_at'),
  duration: bigint('duration', { mode: 'number' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  statusIdx: index('status_idx').on(table.status),
  priorityIdx: index('priority_idx').on(table.priority),
  nextRetryIdx: index('next_retry_idx').on(table.nextRetryAt),
  lockedByIdx: index('locked_by_idx').on(table.lockedBy),
}));

export const config = mysqlTable('config', {
  key: varchar('key', { length: 100 }).primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
});

export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
export type Config = typeof config.$inferSelect;
