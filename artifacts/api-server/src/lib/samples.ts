// Live sample signatures. Because hardcoded historical signatures rot
// (RPC nodes prune old transactions), we fetch a small set of recent
// real signatures from each cluster on startup and cache them. If the
// fetch fails, we serve an empty list rather than misleading the user
// with broken samples.

import { Connection, PublicKey } from "@solana/web3.js";
import { clusterEndpoint, type Cluster } from "./clusters";
import { logger } from "./logger";

export interface Sample {
  signature: string;
  cluster: Cluster;
  label: string;
  description: string;
}

const SEED_PROGRAMS: Array<{ cluster: Cluster; programId: string; label: string; description: string }> = [
  {
    cluster: "mainnet-beta",
    programId: "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
    label: "Recent Jupiter swap",
    description: "A recent swap routed through the Jupiter v6 aggregator on mainnet",
  },
  {
    cluster: "mainnet-beta",
    programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    label: "Recent SPL Token transfer",
    description: "A recent SPL Token program interaction on mainnet",
  },
  {
    cluster: "mainnet-beta",
    programId: "ComputeBudget111111111111111111111111111111",
    label: "Recent compute-budget tx",
    description: "A recent transaction that explicitly sets a compute budget on mainnet",
  },
];

let cache: { samples: Sample[]; expiresAt: number } | null = null;
const TTL_MS = 60 * 60 * 1000;
let inFlight: Promise<Sample[]> | null = null;

async function fetchSamplesFor(seed: (typeof SEED_PROGRAMS)[number]): Promise<Sample | null> {
  try {
    const conn = new Connection(clusterEndpoint(seed.cluster), { commitment: "confirmed" });
    const sigs = await conn.getSignaturesForAddress(new PublicKey(seed.programId), { limit: 25 });
    // Prefer a confirmed, error-free signature so the imported sample is
    // legible. Fall back to any if none are clean.
    const clean = sigs.find((s) => !s.err) ?? sigs[0];
    if (!clean) return null;
    return {
      signature: clean.signature,
      cluster: seed.cluster,
      label: seed.label,
      description: seed.description,
    };
  } catch (err) {
    logger.warn({ err, seed }, "Sample fetch failed");
    return null;
  }
}

async function buildSamples(): Promise<Sample[]> {
  const results = await Promise.all(SEED_PROGRAMS.map(fetchSamplesFor));
  const samples = results.filter((s): s is Sample => s !== null);
  cache = { samples, expiresAt: Date.now() + TTL_MS };
  return samples;
}

export async function getSamples(): Promise<Sample[]> {
  if (cache && cache.expiresAt > Date.now() && cache.samples.length > 0) {
    return cache.samples;
  }
  if (inFlight) return inFlight;
  inFlight = buildSamples().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
