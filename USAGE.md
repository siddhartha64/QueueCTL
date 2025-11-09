# QueueCTL - Quick Usage Guide

## Setup (Choose One)

### Option 1: Local MySQL (Faster)

```bash
# 1. Create database
mysql -u root -p
```

```sql
CREATE DATABASE queuectl_db;
CREATE USER 'queuectl'@'localhost' IDENTIFIED BY 'queuectl_pass';
GRANT ALL PRIVILEGES ON queuectl_db.* TO 'queuectl'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

```bash
# 2. Start QueueCTL
./start.sh
```

### Option 2: Docker MySQL

```bash
./start.sh --docker
```

---

## Using QueueCTL

```bash
# Enqueue jobs
queuectl enqueue '{"command":"echo Hello"}'

# Start worker
queuectl worker start

# Check status
queuectl status

# List jobs
queuectl list

# Show details
queuectl show <job-id>

# Stop workers
queuectl worker stop
```

---

## Multiple Workers

```bash
queuectl worker start -c 3  # Start 3 workers
queuectl worker stop         # Stop all
```

---

## Dead Letter Queue

```bash
queuectl dlq list              # View failed jobs
queuectl dlq retry <job-id>    # Retry a job
```

---

## Configuration

```bash
queuectl config set default_timeout 60000
queuectl config get default_timeout
```

---

## Stop Everything

```bash
./stop.sh          # Local MySQL (keeps DB running)
./stop.sh --docker # Docker MySQL (stops container)
```

---

## Three Ways to Run Commands

1. **Global** (after npm link): `queuectl <command>`
2. **Wrapper**: `./queuectl <command>`
3. **Direct**: `node dist/cli.js <command>`
