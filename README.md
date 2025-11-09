# QueueCTL 🚀

A robust, production-ready job queue system with persistent storage, intelligent retry mechanisms, and Dead Letter Queue (DLQ) support. Built with TypeScript, MySQL, and Docker for maximum reliability and scalability.

![QueueCTL](https://img.shields.io/badge/QueueCTL-v1.0.0-blue)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## ✨ Features

- ✅ **Persistent Job Storage** - MySQL-backed storage ensures jobs survive restarts
- ✅ **Multiple Worker Support** - Scale horizontally with concurrent workers
- ✅ **Intelligent Retry Mechanism** - Exponential backoff with configurable max retries
- ✅ **Dead Letter Queue (DLQ)** - Failed jobs moved to DLQ for manual inspection and retry
- ✅ **Configuration Management** - Runtime configuration without code changes
- ✅ **Priority-Based Execution** - Process high-priority jobs first
- ✅ **Job Scheduling** - Schedule jobs to run at specific times
- ✅ **Timeout Handling** - Prevent jobs from running indefinitely
- ✅ **Fully Containerized** - Docker Compose setup for easy deployment
- ✅ **Clean CLI Interface** - Intuitive command-line interface
- ✅ **Optimistic Locking** - Prevents duplicate job execution
- ✅ **Graceful Shutdown** - Workers handle SIGTERM gracefully

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose installed
- Node.js 18+ (for local development)

### Installation & Setup

1. **Clone the repository**
```bash
git clone <your-repo-url>
cd queuectl
```

2. **Start everything with Docker**
```bash
./start.sh
```

This single command will:
- Build Docker containers
- Start MySQL 8.0 database
- Create database schema
- Make `queuectl` CLI ready to use
- Enter the container shell automatically

3. **Stop everything**
```bash
./stop.sh
```

## 📖 Usage Guide

### Basic Commands

#### Enqueue Jobs

```bash
# Simple job
queuectl enqueue '{"command":"echo Hello World"}'

# Job with priority
queuectl enqueue '{"command":"sleep 1 && echo Priority Job","priority":10}'

# Job with custom ID
queuectl enqueue '{"id":"backup-job-1","command":"backup.sh","max_retries":5}'

# Job with timeout
queuectl enqueue '{"command":"long-running-task.sh","timeout":120000}'

# Scheduled job (runs at specific time)
queuectl enqueue '{"command":"backup.sh","run_at":"2025-12-31T23:59:59Z"}'
```

#### Manage Workers

```bash
# Start a single worker
queuectl worker start

# Start multiple workers (recommended for production)
queuectl worker start -c 5

# Stop all workers
queuectl worker stop
```

#### Monitor Queue

```bash
# View queue status
queuectl status

# List all jobs
queuectl list

# List jobs by state
queuectl list --state pending
queuectl list --state completed
queuectl list --state failed
queuectl list --state dead

# Show job details
queuectl show <job-id>
# Supports partial IDs
queuectl show 35abfff1
```

#### Dead Letter Queue

```bash
# View all dead jobs
queuectl dlq list

# Retry a dead job
queuectl dlq retry <job-id>
```

#### Configuration

```bash
# Set configuration
queuectl config set default_timeout 60000
queuectl config set max_retries 5

# Get configuration
queuectl config get default_timeout
queuectl config get max_retries
```

### Running Commands

You can run commands in three ways:

1. **Inside Container Shell** (Recommended)
```bash
./shell.sh
# Now you're inside the container
queuectl status
```

2. **From Host Machine**
```bash
docker exec queuectl-app queuectl status
docker exec queuectl-app queuectl enqueue '{"command":"echo test"}'
```

3. **Direct Container Access**
```bash
docker exec -it queuectl-app /bin/bash
```

## 🏗️ Architecture

### System Overview

```
┌─────────────────────────────────────┐
│  queuectl-app (Node.js Container)   │
│  ┌───────────────────────────────┐  │
│  │  queuectl CLI                │  │
│  │  - Enqueue jobs              │  │
│  │  - Manage workers            │  │
│  │  - Monitor queue             │  │
│  └───────────────────────────────┘  │
│  ┌───────────────────────────────┐  │
│  │  Worker Processes             │  │
│  │  - Process jobs               │  │
│  │  - Retry logic                │  │
│  │  - DLQ management             │  │
│  └───────────────────────────────┘  │
└──────────────┬──────────────────────┘
               │
               │ MySQL Connection
               ▼
┌─────────────────────────────────────┐
│  queuectl-mysql (MySQL 8.0)          │
│  ┌───────────────────────────────┐  │
│  │  jobs table                  │  │
│  │  - Job storage               │  │
│  │  - State tracking            │  │
│  └───────────────────────────────┘  │
│  ┌───────────────────────────────┐  │
│  │  config table                │  │
│  │  - Runtime configuration     │  │
│  └───────────────────────────────┘  │
│  ┌───────────────────────────────┐  │
│  │  Persistent Volume           │  │
│  │  - Data survives restarts   │  │
│  └───────────────────────────────┘  │
└─────────────────────────────────────┘
```

### Job Lifecycle

```
┌─────────┐
│ pending │ ────┐
└─────────┘     │
                │ Worker picks up
                ▼
         ┌──────────────┐
         │ processing   │
         └──────────────┘
                │
         ┌──────┴──────┐
         │             │
    Success      Failure
         │             │
         ▼             ▼
  ┌──────────┐   ┌─────────┐
  │completed │   │ failed  │
  └──────────┘   └─────────┘
                       │
                  Retry Logic
                  (exponential
                   backoff)
                       │
                  Max retries
                  exceeded?
                       │
                       ▼
                  ┌────────┐
                  │  dead  │
                  │  (DLQ) │
                  └────────┘
```

### Job States

- **`pending`** - Job is waiting to be processed
- **`processing`** - Job is currently being executed by a worker
- **`completed`** - Job finished successfully
- **`failed`** - Job failed but will be retried
- **`dead`** - Job exceeded max retries and moved to DLQ

## 🔄 Retry Mechanism

QueueCTL implements exponential backoff for failed jobs:

- **Attempt 1**: Wait 2 seconds (2¹)
- **Attempt 2**: Wait 4 seconds (2²)
- **Attempt 3**: Wait 8 seconds (2³)
- **Attempt N**: Wait 2^N seconds

After maximum retries are exhausted, the job is moved to the Dead Letter Queue (DLQ) for manual inspection.

### Example Retry Flow

```bash
# Enqueue a job that will fail
queuectl enqueue '{"command":"exit 1","max_retries":3}'

# Start worker
queuectl worker start

# Job will be retried 3 times with exponential backoff
# After 3 failures, job moves to DLQ
```

## 🎯 Advanced Usage

### Priority-Based Processing

Jobs with higher priority values are processed first:

```bash
# High priority job (processed first)
queuectl enqueue '{"command":"urgent-task.sh","priority":100}'

# Normal priority (default: 0)
queuectl enqueue '{"command":"normal-task.sh","priority":0}'

# Low priority
queuectl enqueue '{"command":"background-task.sh","priority":-10}'
```

### Scheduled Jobs

Schedule jobs to run at specific times:

```bash
# Run at specific date/time (ISO 8601 format)
queuectl enqueue '{
  "command": "backup.sh",
  "run_at": "2025-12-31T23:59:59Z"
}'

# Job will remain in pending state until run_at time
```

### Custom Job Configuration

```bash
queuectl enqueue '{
  "id": "custom-job-1",
  "command": "heavy-task.sh",
  "max_retries": 10,
  "priority": 100,
  "timeout": 120000
}'
```

### Multiple Workers

Scale horizontally by running multiple workers:

```bash
# Start 5 workers for parallel processing
queuectl worker start -c 5

# Workers will automatically distribute jobs
# Higher priority jobs processed first
```

## 📊 Monitoring & Debugging

### View Logs

```bash
# MySQL logs
docker logs queuectl-mysql

# App container logs
docker logs queuectl-app

# Follow logs in real-time
docker logs -f queuectl-app
```

### Database Access

```bash
# Access MySQL directly
docker exec -it queuectl-mysql mysql -uqueuectl -pqueuectl_pass queuectl_db

# Useful queries
SELECT * FROM jobs WHERE status='pending';
SELECT * FROM jobs WHERE status='dead';
SELECT COUNT(*) as total, status FROM jobs GROUP BY status;
```

### Queue Statistics

```bash
# Get queue overview
queuectl status

# Output example:
# Queue Status
# 
# State          Count    %
# ─────────────────────────────
# pending        5        41.7%
# processing     1        8.3%
# completed      4        33.3%
# failed         1        8.3%
# dead           1        8.3%
# ─────────────────────────────
# Total: 12 jobs
# Avg Duration: 0.51s
```

## 🛠️ Development

### Local Development Setup

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Run in development mode
npm run dev

# Database migrations
npm run db:push

# Open Drizzle Studio (database GUI)
npm run db:studio
```

### Project Structure

```
queuectl/
├── src/
│   ├── cli.ts              # CLI command definitions
│   ├── worker.ts            # Worker process logic
│   ├── db.ts                # Database operations
│   └── database/
│       ├── connection.ts    # MySQL connection
│       ├── schema.ts         # Database schema
│       └── migrate.ts       # Migration utilities
├── dist/                    # Compiled JavaScript
├── docker/
│   └── docker-compose.yml   # Docker Compose config
├── Dockerfile               # App container definition
├── package.json
├── tsconfig.json
└── README.md
```

## 🔧 Configuration

### Environment Variables

The following environment variables can be set (defaults shown):

```bash
DB_HOST=mysql              # MySQL host
DB_PORT=3306              # MySQL port
DB_USER=queuectl          # MySQL user
DB_PASSWORD=queuectl_pass # MySQL password
DB_NAME=queuectl_db       # Database name
```

### Runtime Configuration

Set configuration values that affect job processing:

```bash
# Set default job timeout (milliseconds)
queuectl config set default_timeout 60000

# Set default max retries
queuectl config set max_retries 5

# Get current values
queuectl config get default_timeout
queuectl config get max_retries
```

## 🐛 Troubleshooting

### Container Won't Start

```bash
# Check Docker is running
docker ps

# View container logs
docker logs queuectl-app
docker logs queuectl-mysql

# Rebuild containers
docker compose -f docker/docker-compose.yml build --no-cache
./start.sh
```

### Workers Not Processing Jobs

```bash
# Check if workers are running
docker exec queuectl-app ps aux | grep worker

# Start worker and watch for errors
docker exec queuectl-app queuectl worker start

# Check queue status
docker exec queuectl-app queuectl status

# Verify jobs are pending
docker exec queuectl-app queuectl list --state pending
```

### Jobs Stuck in Processing

```bash
# Check for zombie workers
docker exec queuectl-app ps aux | grep node

# Stop all workers
docker exec queuectl-app queuectl worker stop

# Restart workers
docker exec queuectl-app queuectl worker start
```

### Database Connection Issues

```bash
# Test MySQL connection
docker exec queuectl-mysql mysqladmin ping -h localhost -uqueuectl -pqueuectl_pass

# Check database exists
docker exec -it queuectl-mysql mysql -uqueuectl -pqueuectl_pass -e "SHOW DATABASES;"

# Recreate schema
docker exec queuectl-app npm run db:push
```

### Clear Everything and Start Fresh

```bash
# Stop and remove all containers and volumes
docker compose -f docker/docker-compose.yml down -v

# Start fresh
./start.sh
```

## 📝 Example Workflows

### Basic Workflow

```bash
# 1. Start containers
./start.sh

# 2. Enter container shell
./shell.sh

# 3. Enqueue some jobs
queuectl enqueue '{"command":"echo Job 1"}'
queuectl enqueue '{"command":"sleep 2 && echo Job 2"}'
queuectl enqueue '{"command":"echo Priority Job","priority":10}'

# 4. Check queue
queuectl status
queuectl list

# 5. Start worker
queuectl worker start

# 6. Wait a few seconds, then check status
queuectl status

# 7. Stop worker
queuectl worker stop

# 8. Exit container
exit

# 9. Stop everything
./stop.sh
```

### Production Workflow

```bash
# Start with multiple workers
docker exec queuectl-app queuectl worker start -c 5

# Monitor queue
docker exec queuectl-app queuectl status

# Check for dead jobs
docker exec queuectl-app queuectl dlq list

# Retry failed jobs
docker exec queuectl-app queuectl dlq retry <job-id>

# View completed jobs
docker exec queuectl-app queuectl list --state completed
```

### Error Handling Workflow

```bash
# Enqueue a job that will fail
queuectl enqueue '{"command":"nonexistent-command","max_retries":3}'

# Start worker
queuectl worker start

# Wait for retries to complete
sleep 15

# Check DLQ
queuectl dlq list

# Inspect the dead job
queuectl show <job-id>

# Retry from DLQ
queuectl dlq retry <job-id>
```

## 🧪 Testing

All commands have been thoroughly tested:

- ✅ Job enqueueing (simple, priority, custom ID, timeout, scheduled)
- ✅ Worker management (start, stop, multiple workers)
- ✅ Queue monitoring (status, list, show)
- ✅ Dead Letter Queue (list, retry)
- ✅ Configuration management (set, get)
- ✅ Error handling (invalid JSON, duplicate IDs, missing fields)
- ✅ Retry mechanism (exponential backoff)
- ✅ Priority-based processing
- ✅ Job state transitions

## 📦 Dependencies

- **commander** - CLI framework
- **drizzle-orm** - TypeScript ORM for MySQL
- **mysql2** - MySQL client for Node.js
- **dotenv** - Environment variable management
- **typescript** - Type safety
- **tsx** - TypeScript execution

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

MIT License - see LICENSE file for details

## 🙏 Acknowledgments

Built with:
- [Drizzle ORM](https://orm.drizzle.team/)
- [Commander.js](https://github.com/tj/commander.js)
- [MySQL](https://www.mysql.com/)
- [Docker](https://www.docker.com/)

---

**QueueCTL** - Reliable job queue management made simple 🚀
