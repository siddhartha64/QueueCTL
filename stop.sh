#!/bin/bash

echo "🛑 Stopping QueueCTL"
echo "===================="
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

# Stop workers if container is running
if docker ps | grep -q queuectl-app; then
  step "Stopping workers..."
  docker exec queuectl-app queuectl worker stop 2>/dev/null || true
  success "Workers stopped"
fi

# Stop and remove containers with force
step "Stopping containers..."
docker-compose -f docker/docker-compose.yml down --remove-orphans 2>/dev/null || {
  # If normal down fails, force remove containers
  docker stop queuectl-app queuectl-mysql 2>/dev/null || true
  docker rm -f queuectl-app queuectl-mysql 2>/dev/null || true
  
  # Force remove network
  docker network rm docker_queuectl-network 2>/dev/null || true
}

success "Containers stopped"

echo ""
echo "===================="
echo -e "${GREEN}✓ QueueCTL stopped${NC}"
echo ""
echo "To start again:"
echo "  ./start.sh"
echo ""
echo "To remove all data (including volumes):"
echo "  docker-compose -f docker/docker-compose.yml down -v"
echo "  docker volume rm docker_mysql_data 2>/dev/null || true"
echo ""
