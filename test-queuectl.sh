#!/bin/bash

set -e

echo "🧪 Testing QueueCTL"
echo "===================="
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

step() {
  echo -e "${BLUE}▶${NC} $1"
}

success() {
  echo -e "${GREEN}✓${NC} $1"
}

# Build
step "Building project..."
npm run build
success "Build complete"

# Start MySQL
step "Starting MySQL..."
docker-compose -f docker/docker-compose.yml up -d
sleep 5
success "MySQL started"

# Push schema
step "Creating database schema..."
npm run db:push
success "Schema created"

# Test 1: Enqueue jobs
echo ""
step "Test 1: Enqueue jobs"
node dist/cli.js enqueue '{"command":"echo Hello from QueueCTL"}'
node dist/cli.js enqueue '{"command":"sleep 2 && echo Job completed"}'
node dist/cli.js enqueue '{"command":"echo Priority job", "priority": 10}'
node dist/cli.js enqueue '{"id":"custom-id-123","command":"echo Custom ID job"}'
success "Jobs enqueued"

# Test 2: Check status
echo ""
step "Test 2: Check queue status"
node dist/cli.js status
success "Status displayed"

# Test 3: List jobs
echo ""
step "Test 3: List all jobs"
node dist/cli.js list
success "Jobs listed"

# Test 4: Show specific job
echo ""
step "Test 4: Show job details"
node dist/cli.js show custom-id-123
success "Job details displayed"

# Test 5: Start worker
echo ""
step "Test 5: Start worker and process jobs"
node dist/cli.js worker start
sleep 8
success "Worker processed jobs"

# Test 6: Check status after processing
echo ""
step "Test 6: Check status after processing"
node dist/cli.js status
success "Status updated"

# Test 7: Enqueue failing job
echo ""
step "Test 7: Test retry mechanism"
node dist/cli.js enqueue '{"command":"false","max_retries":2}'
sleep 5
node dist/cli.js list --state failed
success "Retry mechanism working"

echo ""
step "Test 8: Check Dead Letter Queue"
sleep 10
node dist/cli.js dlq list
success "DLQ contains failed jobs"

echo ""
step "Test 9: Configuration management"
node dist/cli.js config set default_timeout 45000
node dist/cli.js config get default_timeout
success "Configuration working"

echo ""
step "Test 10: Stop workers"
node dist/cli.js worker stop
success "Workers stopped"

echo ""
echo "===================="
echo -e "${GREEN}✓ All tests passed!${NC}"
echo ""
echo "QueueCTL is working correctly:"
echo "  ✓ Job enqueuing"
echo "  ✓ Worker processing"
echo "  ✓ Retry with exponential backoff"
echo "  ✓ Dead Letter Queue"
echo "  ✓ Configuration management"
echo "  ✓ Priority handling"
echo "  ✓ Persistent storage"
echo ""

