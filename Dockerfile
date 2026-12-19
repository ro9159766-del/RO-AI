FROM node:22-alpine

WORKDIR /app

# Install dependencies cleanly
COPY package*.json ./
RUN npm ci

# Copy application source
COPY . .

# Build frontend bundle (dist/)
RUN npm run build

# Persistent volume mount point for owner configuration & hashed passcode
RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
