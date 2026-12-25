FROM node:20-slim

WORKDIR /app

# Copy package manifests first for layer caching
COPY package*.json ./
RUN npm ci --omit=dev

# Copy Prisma schema & generate client
COPY prisma ./prisma
RUN npx prisma generate

# Copy application source
COPY src ./src

ENV NODE_ENV=production
ENV PORT=8000

EXPOSE 8000

CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
