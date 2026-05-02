#Use official Node image
FROM node:20-alpine

#install pnpm
RUN npm install -g pnpm 

#Set working directory
WORKDIR /app

# Copy workspace configs
# We need this first to resolve the "catalog:" versions and workspace map
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./

# Copy Package Definitions
# Copy the package.json of the target app and its local dependencies
# This allows pnpm to calculate the dependency graph without needing the source code yet
COPY artifacts/api-server/package.json ./artifacts/api-server/
COPY lib/api-zod/package.json ./lib/api-zod/
COPY lib/db/package.json ./lib/db/

# Install dependencies
# pnpm will resolve the workspace link and the catalog versions here
RUN pnpm install --frozen-lockfile --prod

#Copy rest of the code
COPY artifacts/api-server/dist ./dist/

#Expose port (important for hosting platforms)
EXPOSE 3000

#Start app
CMD ["node", "dist/index.mjs"]

### Note: This Dockerfile gives large image size like 246MB in size