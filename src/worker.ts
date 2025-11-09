import { spawn } from 'child_process';
import * as db from './db';

export async function runWorker() {
  const workerId = `worker-${process.pid}`;
  let isRunning = true;

  process.on('SIGTERM', () => {
    console.log(`[${workerId}] Shutting down...`);
    isRunning = false;
  });

  console.log(`[${workerId}] Started`);

  while (isRunning) {
    try {
      const jobs = await db.getJobsToProcess(10);
      let jobProcessed = false;

      for (const job of jobs) {
        const locked = await db.lockJob(job.id, workerId);
        if (!locked) continue;

        jobProcessed = true;
        console.log(`[${workerId}] Processing job ${job.id}`);

        await db.updateJobStatus(job.id, 'processing', { startedAt: new Date() });

        try {
          const result = await executeCommand(job.command, job.timeout || 30000);

          if (result.success) {
            await db.completeJob(job.id, result.output || '', result.duration || 0);
            console.log(`[${workerId}] Completed job ${job.id}`);
          } else {
            throw new Error(result.error || 'Command failed');
          }
        } catch (error: any) {
          const attempts = job.attempts + 1;

          console.error(`[${workerId}] Job ${job.id} failed: ${error.message}`);

          if (attempts < job.maxRetries) {
            await db.scheduleRetry(job.id, attempts, error.message);
            console.log(`[${workerId}] Scheduled retry for job ${job.id} (attempt ${attempts})`);
          } else {
            await db.moveToDLQ(job.id, error.message);
            console.log(`[${workerId}] Moved job ${job.id} to DLQ`);
          }
        } finally {
          await db.unlockJob(job.id);
        }

        break;
      }

      if (!jobProcessed) {
        await sleep(1000);
      }
    } catch (error) {
      console.error(`[${workerId}] Error:`, error);
      await sleep(1000);
    }
  }

  console.log(`[${workerId}] Stopped`);
}

async function executeCommand(command: string, timeoutMs: number = 30000): Promise<{
  success: boolean;
  output?: string;
  error?: string;
  duration?: number;
}> {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const [cmd, ...args] = command.split(' ');
    const child = spawn(cmd, args, { shell: true });

    let stdout = '';
    let stderr = '';
    let timeoutId: NodeJS.Timeout | null = null;

    const cleanup = () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (child && !child.killed) {
        child.kill('SIGTERM');
      }
    };

    timeoutId = setTimeout(() => {
      cleanup();
      const duration = Date.now() - startTime;
      resolve({ 
        success: false, 
        error: `Timeout after ${timeoutMs}ms`,
        duration 
      });
    }, timeoutMs);

    child.stdout?.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    child.on('close', (code) => {
      cleanup();
      const duration = Date.now() - startTime;
      if (code === 0) {
        resolve({ success: true, output: stdout, duration });
      } else {
        resolve({ success: false, error: stderr || `Exit code ${code}`, duration });
      }
    });

    child.on('error', (err) => {
      cleanup();
      const duration = Date.now() - startTime;
      resolve({ success: false, error: err.message, duration });
    });
  });
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

if (require.main === module) {
  runWorker().catch(console.error);
}

