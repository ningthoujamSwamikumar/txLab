# STAGE 1: Builder
FROM node:20-alpine AS builder
RUN npm install -g pnpm
WORKDIR /app

# Copy all files
COPY . .

# Install all dependencies (we need devDeps for esbuild)
RUN pnpm install --frozen-lockfile

# Bundle the code into a single index.mjs (and worker files) inside the dist/ folder
RUN pnpm --filter=api-server build

# STAGE 2: Final Production Image (The Ultra-Lean Version)
FROM node:20-alpine
WORKDIR /app

# Copy ONLY the bundled files. 
# No package.json, no pnpm-lock.yaml, no node_modules!
COPY --from=builder /app/artifacts/api-server/dist .

# Ensure we are in production mode
ENV NODE_ENV=production

EXPOSE 3000

# Since we copied the contents of dist directly to /app, 
# we just run the index file directly.
CMD ["node", "index.mjs"]