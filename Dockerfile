FROM node:18-slim

WORKDIR /app

# Install MySQL client and bash utilities
RUN apt-get update && \
    apt-get install -y default-mysql-client bash vim curl && \
    rm -rf /var/lib/apt/lists/*

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./
COPY drizzle.config.ts ./

# Install dependencies
RUN npm install

# Copy source code
COPY src ./src

# Build the CLI
RUN npm run build

# Link queuectl globally in container
RUN npm link

# Set up bash profile
RUN echo 'export PS1="\[\033[0;32m\]queuectl-shell\[\033[0m\]:\[\033[0;34m\]\w\[\033[0m\]\$ "' >> /root/.bashrc
RUN echo 'echo "🚀 QueueCTL Container"' >> /root/.bashrc
RUN echo 'echo "===================="' >> /root/.bashrc
RUN echo 'echo ""' >> /root/.bashrc
RUN echo 'echo "Available commands:"' >> /root/.bashrc
RUN echo 'echo "  queuectl --help"' >> /root/.bashrc
RUN echo 'echo "  queuectl enqueue '"'"'{\"command\":\"echo test\"}'"'"'"' >> /root/.bashrc
RUN echo 'echo "  queuectl worker start"' >> /root/.bashrc
RUN echo 'echo "  queuectl status"' >> /root/.bashrc
RUN echo 'echo ""' >> /root/.bashrc

# Default command
CMD ["/bin/bash"]
