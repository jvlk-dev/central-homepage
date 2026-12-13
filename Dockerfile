# syntax=docker/dockerfile:1

# ---- 1. build the Vite frontend ----
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- 2. production dependencies (better-sqlite3 ships prebuilt binaries; fall back to compiling if none match) ----
FROM node:22-bookworm-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
 || (apt-get update \
     && apt-get install -y --no-install-recommends python3 make g++ \
     && npm ci --omit=dev)

# ---- 3. runtime: Express serves dist/ and the /api routes on :8095 ----
FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    PORT=8095 \
    DATA_DIR=/app/data
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server
COPY --from=build /app/dist ./dist

# SQLite database (central.db) and wallpaper uploads live here: mount it as a volume.
VOLUME /app/data
EXPOSE 8095

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server/index.js"]
