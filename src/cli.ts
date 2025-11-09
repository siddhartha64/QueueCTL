#!/usr/bin/env node

import { Command } from 'commander';
import { spawn } from 'child_process';
import * as db from './db';
import { closeConnection } from './database/connection';
import * as fs from 'fs';
import * as path from 'path';

const program = new Command();
const PID_FILE = path.join(process.cwd(), '.worker-pids');

program
  .name('queuectl')
  .description('Job queue system with retry and DLQ support')
  .version('1.0.0');

// Enqueue command
program
  .command('enqueue <job>')
  .description('Add a new job to the queue')
  .action(async (jobJson: string) => {
    try {
      const input = JSON.parse(jobJson);
      
      if (!input.command) {
        console.error('Error: command is required');
        process.exit(1);
      }
      
      if (input.id) {
        const existing = await db.getJobById(input.id);
        if (existing) {
          console.error(`Error: Job with id "${input.id}" already exists`);
          process.exit(1);
        }
      }
      
      const job = await db.createJob({
        id: input.id,
        command: input.command,
        maxRetries: input.max_retries,
        priority: input.priority,
        timeout: input.timeout,
        runAt: input.run_at ? new Date(input.run_at) : undefined,
      });
      
      console.log(`✓ Job ${job.id.slice(0, 8)} enqueued`);
      process.exit(0);
    } catch (error: any) {
      console.error(`✗ Error: ${error.message}`);
      process.exit(1);
    }
  });

// Worker commands
const workerCmd = program.command('worker').description('Manage workers');

workerCmd
  .command('start')
  .option('-c, --count <number>', 'Number of workers', '1')
  .description('Start worker processes')
  .action(async (options) => {
    const count = parseInt(options.count);
    const pids: number[] = [];
    
    // Use compiled JS (node) instead of tsx
    const workerScript = path.join(__dirname, 'worker.js');
    
    for (let i = 0; i < count; i++) {
      const worker = spawn('node', [workerScript], {
        detached: true,
        stdio: 'ignore',
      });
      
      if (worker.pid) {
        pids.push(worker.pid);
      }
      
      worker.unref();
    }
    
    fs.writeFileSync(PID_FILE, pids.join('\n'));
    console.log(`Started ${count} worker(s)`);
    pids.forEach((pid, i) => {
      console.log(`  Worker ${i + 1} (PID: ${pid})`);
    });
  });

workerCmd
  .command('stop')
  .description('Stop all workers')
  .action(async () => {
    if (!fs.existsSync(PID_FILE)) {
      console.log('No workers running');
      return;
    }
    
    const pids = fs.readFileSync(PID_FILE, 'utf-8')
      .split('\n')
      .filter(Boolean)
      .map(p => parseInt(p));
    
    pids.forEach(pid => {
      try {
        process.kill(pid, 'SIGTERM');
      } catch (e) {
        // Process might already be dead
      }
    });
    
    fs.unlinkSync(PID_FILE);
    console.log('Workers stopped');
  });

// Status command
program
  .command('status')
  .description('Show queue status')
  .action(async () => {
    const stats = await db.getStats();
    
    console.log('\nQueue Status\n');
    console.log('State          Count    %');
    console.log('─────────────────────────────');
    
    const states = ['pending', 'processing', 'completed', 'failed', 'dead'];
    states.forEach(state => {
      const count = stats.byStatus[state] || 0;
      const pct = stats.total > 0 ? ((count / stats.total) * 100).toFixed(1) : '0.0';
      console.log(`${state.padEnd(14)} ${String(count).padEnd(8)} ${pct}%`);
    });
    
    console.log('─────────────────────────────');
    console.log(`Total: ${stats.total} jobs`);
    if (stats.avgDuration > 0) {
      console.log(`Avg Duration: ${(stats.avgDuration / 1000).toFixed(2)}s`);
    }
    console.log();
  });

// List command
program
  .command('list')
  .option('-s, --state <state>', 'Filter by state')
  .description('List jobs')
  .action(async (options) => {
    try {
      let jobs;
      
      if (options.state) {
        jobs = await db.getJobsByStatus(options.state as any);
      } else {
        jobs = await db.getAllJobs();
      }
      
      if (jobs.length === 0) {
        console.log('No jobs found');
        return;
      }
      
      console.log('\nID                                   Command                        State         Attempts');
      console.log('────────────────────────────────────────────────────────────────────────────────────────────');
      
      jobs.slice(0, 50).forEach(job => {
        const id = job.id.slice(0, 36);
        const cmd = job.command.slice(0, 30).padEnd(30);
        const state = job.status.padEnd(13);
        const attempts = `${job.attempts}/${job.maxRetries}`;
        console.log(`${id} ${cmd} ${state} ${attempts}`);
      });
      
      if (jobs.length > 50) {
        console.log(`\n... and ${jobs.length - 50} more`);
      }
      console.log();
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

// Show command
program
  .command('show <jobId>')
  .description('Show job details')
  .action(async (jobId: string) => {
    try {
      // Try exact match first
      let job = await db.getJobById(jobId);
      
      // If not found, try partial match
      if (!job) {
        const allJobs = await db.getAllJobs();
        job = allJobs.find(j => j.id.startsWith(jobId));
      }
      
      if (!job) {
        console.error(`Job ${jobId} not found`);
        process.exit(1);
      }
      
      console.log('\nJob Details\n');
      console.log(`ID:           ${job.id}`);
      console.log(`Command:      ${job.command}`);
      console.log(`Status:       ${job.status}`);
      console.log(`Attempts:     ${job.attempts}/${job.maxRetries}`);
      console.log(`Priority:     ${job.priority}`);
      console.log(`Timeout:      ${job.timeout}ms`);
      if (job.runAt) console.log(`Run At:       ${job.runAt.toISOString()}`);
      if (job.duration) console.log(`Duration:     ${(job.duration / 1000).toFixed(2)}s`);
      if (job.output) {
        console.log(`\nOutput:\n${job.output}`);
      }
      if (job.error) {
        console.log(`\nError:\n${job.error}`);
      }
      console.log();
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

// DLQ commands
const dlqCmd = program.command('dlq').description('Manage Dead Letter Queue');

dlqCmd
  .command('list')
  .description('View dead jobs')
  .action(async () => {
    const jobs = await db.getDLQJobs();
    
    if (jobs.length === 0) {
      console.log('DLQ is empty');
      return;
    }
    
    console.log('\nDead Letter Queue\n');
    console.log('ID                                   Command                        Error');
    console.log('────────────────────────────────────────────────────────────────────────────────────────');
    
    jobs.forEach(job => {
      const id = job.id.slice(0, 36);
      const cmd = job.command.slice(0, 30).padEnd(30);
      const err = (job.error || 'Unknown').slice(0, 40);
      console.log(`${id} ${cmd} ${err}`);
    });
    console.log();
  });

dlqCmd
  .command('retry <jobId>')
  .description('Retry a dead job')
  .action(async (jobId: string) => {
    try {
      // Try exact match first
      let job = await db.getJobById(jobId);
      
      // If not found, try partial match
      if (!job) {
        const allJobs = await db.getAllJobs();
        job = allJobs.find(j => j.id.startsWith(jobId));
      }
      
      if (!job) {
        console.error(`Job ${jobId} not found`);
        process.exit(1);
      }
      
      if (job.status !== 'dead') {
        console.error(`Job ${jobId} is not in DLQ`);
        process.exit(1);
      }
      
      await db.retryFromDLQ(job.id);
      console.log(`Job ${job.id.slice(0, 8)} moved back to queue`);
    } catch (error: any) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  });

// Config commands
const configCmd = program.command('config').description('Manage configuration');

configCmd
  .command('set <key> <value>')
  .description('Set configuration value')
  .action(async (key: string, value: string) => {
    await db.setConfig(key, value);
    console.log(`${key} = ${value}`);
  });

configCmd
  .command('get <key>')
  .description('Get configuration value')
  .action(async (key: string) => {
    const value = await db.getConfig(key);
    console.log(`${key} = ${value || 'not set'}`);
    await closeConnection();
    process.exit(0);
  });

// Parse and add cleanup on exit
program.parseAsync(process.argv).then(async () => {
  await closeConnection();
  process.exit(0);
}).catch(async (error) => {
  console.error(error.message);
  await closeConnection();
  process.exit(1);
});

