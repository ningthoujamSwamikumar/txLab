# TxLab — Solana incident replay workflow

## What it is

TxLab turns a single Solana transaction signature into a sharable incident
bundle: overview, instruction/CPI timeline, account-state diff, root-cause
hint, replay variants, and exportable bundle (JSON / Markdown / GitHub
issue draft). Built for protocol/backend engineers, auditors, and infra
responders debugging failed or suspicious on-chain transactions.

## Stack

- **Frontend**: React + Vite + wouter + shadcn/ui + Tailwind, dense
  monospace dark theme. Lives in `artifacts/txlab/`, served at `/`.
- **Backend**: Express + `@solana/web3.js` v1 + Drizzle ORM.
  Lives in `artifacts/api-server/`, served at `/api`.
- **Database**: Replit-provisioned PostgreSQL with `incidents` and
  `replay_runs` tables (bundles stored as JSONB).
- **API contract**: OpenAPI spec at `lib/api-spec/openapi.yaml`.
  Codegen produces React Query hooks (`@workspace/api-client-react`)
  and Zod schemas (`@workspace/api-zod`).

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET  | `/api/healthz` | Health check |
| GET  | `/api/samples` | Live recent sample signatures (one per seeded program) |
| GET  | `/api/stats` | Workspace totals + error/program breakdowns |
| GET  | `/api/incidents` | Recent incidents (limit 20) |
| POST | `/api/incidents/import` | Fetch a tx, normalize, persist bundle |
| GET  | `/api/incidents/:id` | Stored incident bundle |
| GET  | `/api/incidents/:id/replays` | List replay runs for incident |
| POST | `/api/incidents/:id/replays` | Run a semantic replay variant |
| GET  | `/api/incidents/:id/export` | Render export in `json` / `md` / `github` |

## Key design decisions

- **Live samples instead of hardcoded signatures.** RPC nodes prune old
  transactions, so the `/samples` endpoint queries each cluster on
  startup (with 1h cache) for a recent confirmed signature touching a
  seeded program (Jupiter v6, SPL Token, Compute Budget). Samples never
  break.
- **Semantic, not bit-identical, replays.** True bit-identical replay
  needs the original signers and historical state. Instead, replay
  variants (`fresh_blockhash`, `higher_compute`, `higher_priority_fee`,
  `signer_check`, `ata_check`) deterministically synthesize a likely
  outcome from the original bundle, the heuristic root cause, and the
  variant. This is honestly labeled in the UI and logs.
- **Heuristic root-cause hints.** `lib/heuristics.ts` pattern-matches
  logs and error summaries against a curated rule set
  (insufficient funds, missing ATA, missing signer, compute exhausted,
  stale blockhash, slippage, wrong owner, account not initialized,
  custom program error). Always surfaces something — even "unclassified"
  with low confidence.
- **JSONB bundles in PG.** The whole normalized incident bundle
  (timeline, diffs, touched programs/accounts, raw logs) is persisted
  as JSONB on the incident row. Subsequent `GET /incidents/:id` and
  `/export` calls just read the row — no re-fetching from RPC.

## Layout

```
artifacts/txlab/                 React + Vite frontend (path: /)
artifacts/api-server/            Express API (path: /api)
artifacts/mockup-sandbox/        Component preview sandbox (path: /__mockup)
lib/api-spec/                    OpenAPI source of truth
lib/api-client-react/            Generated React Query hooks
lib/api-zod/                     Generated Zod validators
lib/db/                          Drizzle schema and pool
```

Backend libs of note:

- `artifacts/api-server/src/lib/solanaService.ts` — `fetchAndNormalize`
  (signature → IncidentBundle) and `synthesizeReplay` (bundle + variant
  → ReplayRun).
- `artifacts/api-server/src/lib/heuristics.ts` — root-cause inference.
- `artifacts/api-server/src/lib/programs.ts` — curated program-ID label
  registry.
- `artifacts/api-server/src/lib/exporters.ts` — JSON / Markdown /
  GitHub-issue renderers.
- `artifacts/api-server/src/lib/samples.ts` — live sample fetcher with
  cache.

## Running locally

Workflows are auto-managed by Replit:

- `artifacts/api-server: API Server` — Express on port 8080, proxied at `/api`.
- `artifacts/txlab: web` — Vite on port 19668, proxied at `/`.
- `artifacts/mockup-sandbox: Component Preview Server` — for UI exploration.

After API or schema changes, run `pnpm --filter @workspace/db run push`
and `pnpm --filter @workspace/api-spec run codegen` as needed.

## What is intentionally NOT here

- No authentication, no users, no logout UI — TxLab is a single-tenant
  workspace per deployment.
- No paid RPC providers — we use the free public Solana endpoints
  (`api.{cluster}.solana.com`). Heavy use will get rate-limited.
- No emojis anywhere in the UI.
