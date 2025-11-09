import { database } from './database/connection';
import { jobs, config, Job, NewJob } from './database/schema';
import { eq, and, or, lte, isNull } from 'drizzle-orm';
import { randomUUID } from 'crypto';

export async function createJob(data: Partial<NewJob>): Promise<Job> {
  const job: NewJob = {
    id: data.id || randomUUID(),
    command: data.command!,
    status: 'pending',
    attempts: 0,
    maxRetries: data.maxRetries ?? 3,
    priority: data.priority ?? 0,
    timeout: data.timeout ?? 30000,
    runAt: data.runAt,
  };

  await database.insert(jobs).values(job);
  
  const created = await database.query.jobs.findFirst({
    where: eq(jobs.id, job.id),
  });
  
  return created!;
}

export async function getJobById(id: string): Promise<Job | undefined> {
  return await database.query.jobs.findFirst({
    where: eq(jobs.id, id),
  });
}

export async function getJobsToProcess(limit: number = 10): Promise<Job[]> {
  const now = new Date();
  
  return await database.query.jobs.findMany({
    where: and(
      or(
        eq(jobs.status, 'pending'),
        and(
          eq(jobs.status, 'failed'),
          lte(jobs.nextRetryAt, now)
        )
      ),
      isNull(jobs.lockedBy),
      or(
        isNull(jobs.runAt),
        lte(jobs.runAt, now)
      )
    ),
    orderBy: (jobs, { desc, asc }) => [desc(jobs.priority), asc(jobs.createdAt)],
    limit,
  });
}

export async function lockJob(jobId: string, workerId: string): Promise<boolean> {
  const result = await database
    .update(jobs)
    .set({
      lockedBy: workerId,
      lockedAt: new Date(),
    })
    .where(and(
      eq(jobs.id, jobId),
      isNull(jobs.lockedBy)
    ));
  
  return result[0].affectedRows > 0;
}

export async function unlockJob(jobId: string): Promise<void> {
  await database
    .update(jobs)
    .set({
      lockedBy: null,
      lockedAt: null,
    })
    .where(eq(jobs.id, jobId));
}

export async function updateJobStatus(
  jobId: string, 
  status: typeof jobs.$inferSelect.status,
  updates: Partial<Job> = {}
): Promise<void> {
  await database
    .update(jobs)
    .set({
      status,
      ...updates,
    })
    .where(eq(jobs.id, jobId));
}

export async function completeJob(jobId: string, output: string, duration: number): Promise<void> {
  await database
    .update(jobs)
    .set({
      status: 'completed',
      output,
      duration,
      completedAt: new Date(),
    })
    .where(eq(jobs.id, jobId));
}

export async function scheduleRetry(jobId: string, attempts: number, error: string): Promise<void> {
  const backoffSeconds = Math.pow(2, attempts);
  const nextRetryAt = new Date(Date.now() + backoffSeconds * 1000);
  
  await database
    .update(jobs)
    .set({
      status: 'failed',
      attempts,
      error,
      nextRetryAt,
    })
    .where(eq(jobs.id, jobId));
}

export async function moveToDLQ(jobId: string, error: string): Promise<void> {
  await database
    .update(jobs)
    .set({
      status: 'dead',
      error,
    })
    .where(eq(jobs.id, jobId));
}

export async function retryFromDLQ(jobId: string): Promise<void> {
  await database
    .update(jobs)
    .set({
      status: 'pending',
      attempts: 0,
      error: null,
      nextRetryAt: null,
    })
    .where(eq(jobs.id, jobId));
}

export async function getJobsByStatus(status: typeof jobs.$inferSelect.status): Promise<Job[]> {
  return await database.query.jobs.findMany({
    where: eq(jobs.status, status),
    orderBy: (jobs, { desc }) => [desc(jobs.createdAt)],
  });
}

export async function getAllJobs(): Promise<Job[]> {
  return await database.query.jobs.findMany({
    orderBy: (jobs, { desc }) => [desc(jobs.createdAt)],
  });
}

export async function getDLQJobs(): Promise<Job[]> {
  return await getJobsByStatus('dead');
}

export async function getConfig(key: string): Promise<string | null> {
  const result = await database.query.config.findFirst({
    where: eq(config.key, key),
  });
  return result?.value || null;
}

export async function setConfig(key: string, value: string): Promise<void> {
  await database
    .insert(config)
    .values({ key, value })
    .onDuplicateKeyUpdate({
      set: { value, updatedAt: new Date() },
    });
}

export async function getStats() {
  const allJobs = await getAllJobs();
  const total = allJobs.length;
  
  const byStatus = allJobs.reduce((acc, job) => {
    acc[job.status] = (acc[job.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const completed = allJobs.filter(j => j.status === 'completed' && j.duration);
  const avgDuration = completed.length > 0
    ? completed.reduce((sum, j) => sum + (j.duration || 0), 0) / completed.length
    : 0;
  
  return { total, byStatus, avgDuration };
}

