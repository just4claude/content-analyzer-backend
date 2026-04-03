# Backend Dockerfile for Railway / Render / Fly.io
FROM node:20-slim

# Install system dependencies
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install yt-dlp
RUN pip3 install yt-dlp --break-system-packages

WORKDIR /app

# Install Node dependencies
COPY package*.json ./
RUN npm install --production

# Copy source
COPY . .

# Create tmp directory
RUN mkdir -p tmp

EXPOSE 3001

CMD ["node", "server.js"]
