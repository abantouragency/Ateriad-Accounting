FROM node:24-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

COPY backend/src ./src
COPY database/migrations ./database/migrations

ENV PORT=8080 \
    DB_PATH=/data/capitalist.db \
    MIGRATIONS_DIR=/app/database/migrations

RUN mkdir -p /data && chown -R node:node /data /app
USER node

EXPOSE 8080
CMD ["node", "src/server.js"]
