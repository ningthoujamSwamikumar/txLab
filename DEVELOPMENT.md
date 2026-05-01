# TxLab — Local Development Guide

TxLab is a monorepo managed with **pnpm workspaces**. It contains two
runnable artifacts:

| Artifact | Path | Default port | Serves |
|---|---|---|---|
| API server | `artifacts/api-server/` | `8080` | `/api/*` — Express + Solana RPC |
| Web frontend | `artifacts/txlab/` | `5173` | `/` — React + Vite |

The frontend's Vite dev server proxies all `/api` requests to the API
server automatically in development, so you only ever open one browser
tab (`http://localhost:5173`).

---

## Prerequisites

| Tool | Minimum version | Install |
|---|---|---|
| Node.js | 20 | https://nodejs.org or `nvm install 20` |
| pnpm | 10 | `npm install -g pnpm@10` |
| PostgreSQL | 14 | https://postgresql.org or `brew install postgresql@14` |

---

## Quick start

```bash
# 1. Clone the repository
git clone <repo-url>
cd txlab

# 2. Install all workspace dependencies
pnpm install

# 3. Set up environment variables
cp .env.example .env
# Edit .env — at minimum set DATABASE_URL

# 4. Create the database (if it doesn't exist yet)
createdb txlab        # or use psql / pgAdmin

# 5. Push the database schema
DATABASE_URL=<your-url> pnpm --filter @workspace/db run push

# 6. Start both services (two terminals)
#   Terminal 1 — API server
DATABASE_URL=<your-url> pnpm --filter @workspace/api-server run dev

#   Terminal 2 — Frontend
pnpm --filter @workspace/txlab run dev

# 7. Open http://localhost:5173
```

---

## Environment variables

### API server (`artifacts/api-server/`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string, e.g. `postgresql://postgres:postgres@localhost:5432/txlab` |
| `PORT` | No | `8080` | Port the Express server listens on |
| `NODE_ENV` | No | `development` | Set to `production` for production builds |
| `LOG_LEVEL` | No | `debug` in dev, `info` in prod | Pino log level |

### Frontend (`artifacts/txlab/`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `5173` | Vite dev server port |
| `API_PORT` | No | `8080` | Which port to proxy `/api` requests to |
| `BASE_PATH` | No | `/` | Base URL path prefix (used when serving under a sub-path) |

### Using a `.env` file

pnpm does not load `.env` files automatically. The easiest approach is
to either:

**Option A — export in your shell session:**
```bash
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/txlab
pnpm --filter @workspace/api-server run dev
```

**Option B — prefix each command:**
```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/txlab \
  pnpm --filter @workspace/api-server run dev
```

**Option C — use `dotenv-cli` (install once globally):**
```bash
npm install -g dotenv-cli
dotenv -e .env -- pnpm --filter @workspace/api-server run dev
dotenv -e .env -- pnpm --filter @workspace/txlab run dev
```

**Option D — use `direnv` (recommended for everyday development):**
```bash
brew install direnv          # or your platform's package manager
echo 'eval "$(direnv hook bash)"' >> ~/.bashrc   # or zshrc / fish config
cp .env.example .env         # fill in your values
echo '.env' >> .gitignore    # if not already ignored
direnv allow                 # loads .env automatically when you cd into the repo
```

---

## Running services individually

### API server only

```bash
# Development (watch mode — rebuilds on change via esbuild)
DATABASE_URL=<url> PORT=8080 pnpm --filter @workspace/api-server run dev

# Production-style (build then start)
DATABASE_URL=<url> PORT=8080 pnpm --filter @workspace/api-server run build
DATABASE_URL=<url> PORT=8080 pnpm --filter @workspace/api-server run start
```

Verify it's up:
```bash
curl http://localhost:8080/api/healthz
# {"status":"ok"}
```

### Frontend only

```bash
# Development (Vite HMR — proxies /api to port 8080 by default)
pnpm --filter @workspace/txlab run dev

# Build for production
pnpm --filter @workspace/txlab run build
# Outputs to artifacts/txlab/dist/public/

# Preview the production build locally
pnpm --filter @workspace/txlab run serve
```

### Running both with one command

If you have `concurrently` installed globally:
```bash
npm install -g concurrently
concurrently \
  "DATABASE_URL=<url> PORT=8080 pnpm --filter @workspace/api-server run dev" \
  "API_PORT=8080 pnpm --filter @workspace/txlab run dev"
```

Or add a root-level `dev` script to `package.json`:
```json
"dev": "concurrently \"DATABASE_URL=$DATABASE_URL pnpm --filter @workspace/api-server run dev\" \"pnpm --filter @workspace/txlab run dev\""
```

---

## Database

Schema is defined in `lib/db/src/schema/incidents.ts` using
[Drizzle ORM](https://orm.drizzle.team/).

```bash
# Apply schema changes to the database
DATABASE_URL=<url> pnpm --filter @workspace/db run push

# Generate a migration file (for production workflows)
DATABASE_URL=<url> pnpm --filter @workspace/db run generate

# Open Drizzle Studio (visual DB browser)
DATABASE_URL=<url> pnpm --filter @workspace/db run studio
```

Tables created:

| Table | Purpose |
|---|---|
| `incidents` | Stores imported transaction bundles (full JSONB payload) |
| `replay_runs` | Stores semantic replay results per incident |

---

## API codegen

The API contract is defined in `lib/api-spec/openapi.yaml`. Whenever
you change the spec, regenerate the TypeScript client and Zod validators:

```bash
pnpm --filter @workspace/api-spec run codegen
```

This runs [Orval](https://orval.dev/) and produces:
- `lib/api-client-react/src/generated/` — React Query hooks
- `lib/api-zod/src/generated/` — Zod validation schemas

After regenerating, run the type-checker to catch any contract drift:
```bash
pnpm run typecheck
```

---

## Type-checking

```bash
# Check the entire monorepo (libs first, then artifacts)
pnpm run typecheck

# Check a single artifact
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/txlab run typecheck
```

---

## Repository layout

```
txlab/
├── artifacts/
│   ├── api-server/          Express API — Solana RPC, heuristics, routes
│   │   └── src/
│   │       ├── app.ts       Express app setup
│   │       ├── index.ts     Entry point (port binding)
│   │       ├── lib/
│   │       │   ├── clusters.ts      RPC endpoint map
│   │       │   ├── exporters.ts     JSON / Markdown / GitHub export renderers
│   │       │   ├── heuristics.ts    Root-cause pattern rules
│   │       │   ├── incidentTypes.ts Internal bundle types
│   │       │   ├── logger.ts        Pino logger singleton
│   │       │   ├── programs.ts      Program-ID → label registry
│   │       │   ├── samples.ts       Live sample signature fetcher
│   │       │   └── solanaService.ts Tx fetcher + semantic replay engine
│   │       └── routes/
│   │           ├── health.ts        GET /api/healthz
│   │           ├── incidents.ts     GET|POST /api/incidents[/:id][/export]
│   │           ├── replays.ts       GET|POST /api/incidents/:id/replays
│   │           ├── samples.ts       GET /api/samples
│   │           └── stats.ts         GET /api/stats
│   └── txlab/               React + Vite frontend
│       └── src/
│           ├── App.tsx       Root component + router
│           ├── main.tsx      Entry point
│           ├── pages/        One file per route
│           │   ├── home.tsx
│           │   └── incident/
│           │       ├── diff.tsx
│           │       ├── overview.tsx
│           │       ├── replays.tsx
│           │       └── timeline.tsx
│           └── components/
│               ├── incidents/
│               │   ├── ExportModal.tsx
│               │   └── IncidentSidebar.tsx
│               └── ui/           shadcn/ui components
├── lib/
│   ├── api-spec/            OpenAPI 3.1 source of truth
│   │   └── openapi.yaml
│   ├── api-client-react/    Generated React Query hooks (do not edit)
│   ├── api-zod/             Generated Zod validators (do not edit)
│   └── db/                  Drizzle schema + pool
│       └── src/schema/
│           └── incidents.ts
├── .env.example             Template for local environment variables
├── pnpm-workspace.yaml      Workspace package discovery + catalog pins
└── DEVELOPMENT.md           This file
```

---

## Solana RPC notes

TxLab uses the **free public Solana RPC endpoints** by default:

| Cluster | URL |
|---|---|
| mainnet-beta | `https://api.mainnet-beta.solana.com` |
| devnet | `https://api.devnet.solana.com` |
| testnet | `https://api.testnet.solana.com` |

These endpoints have rate limits (~100 requests/min per IP). For heavy
usage or production deployments, swap in a dedicated RPC URL by updating
`artifacts/api-server/src/lib/clusters.ts`:

```ts
export function clusterEndpoint(cluster: Cluster): string {
  switch (cluster) {
    case "mainnet-beta":
      return process.env.SOLANA_RPC_MAINNET ?? "https://api.mainnet-beta.solana.com";
    case "devnet":
      return process.env.SOLANA_RPC_DEVNET ?? "https://api.devnet.solana.com";
    case "testnet":
      return process.env.SOLANA_RPC_TESTNET ?? "https://api.testnet.solana.com";
  }
}
```

Popular free-tier RPC providers: [Helius](https://helius.dev),
[QuickNode](https://quicknode.com), [Alchemy](https://alchemy.com).

---

## Production deployment

TxLab can be deployed to any platform that can run Node.js and connect to
a PostgreSQL database.

### Build steps

```bash
# 1. Install dependencies
pnpm install --frozen-lockfile

# 2. Push schema to production database
DATABASE_URL=<prod-url> pnpm --filter @workspace/db run push

# 3. Build the API server
NODE_ENV=production pnpm --filter @workspace/api-server run build
# Output: artifacts/api-server/dist/index.mjs

# 4. Build the frontend
BASE_PATH=/ pnpm --filter @workspace/txlab run build
# Output: artifacts/txlab/dist/public/
```

### Running in production

```bash
# API server
DATABASE_URL=<prod-url> NODE_ENV=production PORT=8080 \
  node --enable-source-maps artifacts/api-server/dist/index.mjs

# Frontend — serve the static build with any HTTP server
# Example using `serve`:
npx serve -s artifacts/txlab/dist/public -l 3000
```

### Routing in production

The API server and the frontend static files must be served from the
same origin (to avoid CORS issues with the `/api` prefix). A typical
Nginx config:

```nginx
server {
    listen 80;

    location /api/ {
        proxy_pass http://localhost:8080;
        proxy_set_header Host $host;
    }

    location / {
        root /path/to/artifacts/txlab/dist/public;
        try_files $uri $uri/ /index.html;
    }
}
```

Or use a single Node.js server that serves both the static files and the
API (e.g. with Express's `express.static` middleware pointing at the
Vite build output).

---

## Common issues

### `ECONNREFUSED 127.0.0.1:8080` in the browser console

The API server isn't running or isn't on port 8080. Start it first, or
set `API_PORT` in your environment to match whatever port it's using.

### `429 Too Many Requests` from Solana RPC

You've hit the public endpoint rate limit. Wait a moment and retry, or
configure a dedicated RPC URL (see "Solana RPC notes" above).

### `DATABASE_URL must be set` error

The api-server requires a PostgreSQL connection. Export `DATABASE_URL`
before running, or prefix the command with it.

### Typecheck fails after changing `openapi.yaml`

Run `pnpm --filter @workspace/api-spec run codegen` to regenerate the
client and validators, then re-run `pnpm run typecheck`.
