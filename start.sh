#!/bin/bash

set -e

echo "🚀 Starting QueueCTL with Docker"
echo "================================="
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

step() {
  echo -e "${BLUE}▶${NC} $1"
}

success() {
  echo -e "${GREEN}✓${NC} $1"
}

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo "❌ Docker is not running. Please start Docker first."
  exit 1
fi

# Build and start containers
step "Building and starting containers..."
docker-compose -f docker/docker-compose.yml up -d --build
success "Containers started"

# Wait for MySQL
step "Waiting for MySQL to be ready..."
sleep 8

for i in {1..30}; do
  if docker exec queuectl-mysql mysqladmin ping -h localhost -uqueuectl -pqueuectl_pass > /dev/null 2>&1; then
    success "MySQL is ready"
    break
  fi
  
  if [ $i -eq 30 ]; then
    echo "❌ MySQL failed to start"
    exit 1
  fi
  
  sleep 1
done

# Push database schema
step "Creating database schema..."
docker exec queuectl-app npm run db:push
success "Database schema created"

echo ""
echo "================================="
echo -e "${GREEN}✓ QueueCTL is ready!${NC}"
echo ""
echo "Entering queuectl container shell..."
echo ""
sleep 1

# Automatically enter the container
docker exec -it queuectl-app /bin/bash
