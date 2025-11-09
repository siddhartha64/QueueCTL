#!/bin/bash
# Quick script to enter the queuectl container

if ! docker ps | grep -q queuectl-app; then
  echo "❌ queuectl-app container is not running"
  echo "Start it with: ./start.sh"
  exit 1
fi

echo "🚀 Entering QueueCTL container..."
docker exec -it queuectl-app /bin/bash

