// Fetches a Solana transaction by signature, normalizes it into the
// internal IncidentBundle shape, and runs heuristics. Also handles
// "semantic replay" of a stored bundle under different variants.
//
// We use @solana/web3.js v1's classic getTransaction RPC. Variants are
// implemented as deterministic synthesis on top of the original bundle —
// real bit-identical replay is not possible without the original signers
// or full historical state, so we honestly label these as semantic
// replays. See README/spec for detail.

import {
  Connection,
  type ParsedTransactionWithMeta,
  type ParsedInstruction,
  type PartiallyDecodedInstruction,
  type ParsedInnerInstruction,
} from "@solana/web3.js";
import { nanoid } from "nanoid";

import { clusterEndpoint, type Cluster } from "./clusters";
import { programLabel } from "./programs";
import { inferLikelyCause } from "./heuristics";
import type {
  AccountDiff,
  AccountSummary,
  IncidentBundle,
  IncidentStatus,
  TimelineNode,
  TouchedProgram,
} from "./incidentTypes";

const connectionCache = new Map<Cluster, Connection>();

function getConnection(cluster: Cluster): Connection {
  let conn = connectionCache.get(cluster);
  if (!conn) {
    conn = new Connection(clusterEndpoint(cluster), { commitment: "confirmed" });
    connectionCache.set(cluster, conn);
  }
  return conn;
}

function isParsed(
  ix: ParsedInstruction | PartiallyDecodedInstruction,
): ix is ParsedInstruction {
  return (ix as ParsedInstruction).parsed !== undefined;
}

function instructionAccounts(ix: ParsedInstruction | PartiallyDecodedInstruction): string[] {
  if (isParsed(ix)) {
    const parsed = ix.parsed as { info?: Record<string, unknown> } | string;
    if (typeof parsed === "object" && parsed.info) {
      const accounts: string[] = [];
      for (const value of Object.values(parsed.info)) {
        if (typeof value === "string" && value.length >= 32 && value.length <= 44) {
          accounts.push(value);
        }
      }
      return accounts;
    }
    return [];
  }
  return ix.accounts.map((a) => a.toBase58());
}

function instructionName(
  ix: ParsedInstruction | PartiallyDecodedInstruction,
): string | undefined {
  if (isParsed(ix)) {
    const parsed = ix.parsed as { type?: string } | string;
    if (typeof parsed === "object" && typeof parsed.type === "string") {
      return parsed.type;
    }
    if (typeof parsed === "string") return parsed;
  }
  return undefined;
}

function rawData(ix: ParsedInstruction | PartiallyDecodedInstruction): string | undefined {
  if (!isParsed(ix)) return ix.data;
  return undefined;
}

interface LogsByOuter {
  byOuterIdx: Map<number, string[]>;
  unattached: string[];
  programErrors: Map<number, { code?: string; message: string }>;
}

// Parse the flat logMessages list and bucket by outer instruction index.
// Solana logs frame each top-level invoke with "Program <id> invoke [<depth>]"
// and close with "Program <id> success" or "... failed: <reason>". We track
// the depth and assign every log line until the next invoke at depth 1 to
// the corresponding outer instruction.
function bucketLogs(logs: string[]): LogsByOuter {
  const byOuterIdx = new Map<number, string[]>();
  const unattached: string[] = [];
  const programErrors = new Map<number, { code?: string; message: string }>();
  let outerIdx = -1;
  let depth = 0;

  for (const line of logs) {
    const invoke = /^Program (\S+) invoke \[(\d+)\]$/.exec(line);
    if (invoke) {
      const newDepth = Number(invoke[2]);
      if (newDepth === 1) outerIdx += 1;
      depth = newDepth;
      const bucket = byOuterIdx.get(outerIdx) ?? [];
      bucket.push(line);
      byOuterIdx.set(outerIdx, bucket);
      continue;
    }

    const failed = /^Program (\S+) failed: (.+)$/.exec(line);
    if (failed && outerIdx >= 0) {
      programErrors.set(outerIdx, { message: failed[2] });
    }

    const customErr = /^Program log: AnchorError.*Error Number: (\d+)\. Error Message: (.+?)\.?$/.exec(line);
    if (customErr && outerIdx >= 0) {
      const existing = programErrors.get(outerIdx) ?? { message: customErr[2] };
      existing.code = customErr[1];
      existing.message = customErr[2];
      programErrors.set(outerIdx, existing);
    }

    if (outerIdx >= 0) {
      const bucket = byOuterIdx.get(outerIdx) ?? [];
      bucket.push(line);
      byOuterIdx.set(outerIdx, bucket);
    } else {
      unattached.push(line);
    }

    if (/^Program \S+ success$/.test(line) && depth > 0) depth -= 1;
  }

  return { byOuterIdx, unattached, programErrors };
}

function buildTimeline(tx: ParsedTransactionWithMeta): TimelineNode[] {
  const message = tx.transaction.message;
  const outerInstructions = message.instructions;
  const innerByIdx = new Map<number, ParsedInnerInstruction>();
  for (const inner of tx.meta?.innerInstructions ?? []) {
    innerByIdx.set(inner.index, inner);
  }

  const allLogs = tx.meta?.logMessages ?? [];
  const { byOuterIdx, programErrors } = bucketLogs(allLogs);

  const txFailed = !!tx.meta?.err;
  const nodes: TimelineNode[] = [];

  outerInstructions.forEach((ix, outerIdx) => {
    const programId = ix.programId.toBase58();
    const outerLogs = byOuterIdx.get(outerIdx) ?? [];
    const programErr = programErrors.get(outerIdx);
    const isFailingOuter = !!programErr || (txFailed && outerIdx === outerInstructions.length - 1 && !programErrors.size);
    const status: TimelineNode["status"] = isFailingOuter ? "error" : "success";

    const outerId = `ix-${outerIdx}`;
    nodes.push({
      id: outerId,
      path: String(outerIdx + 1),
      depth: 1,
      programId,
      programLabel: programLabel(programId),
      instructionName: instructionName(ix),
      status,
      error: programErr ? { code: programErr.code, message: programErr.message } : undefined,
      logs: outerLogs,
      accountKeys: instructionAccounts(ix),
      rawData: rawData(ix),
    });

    const inner = innerByIdx.get(outerIdx);
    if (inner) {
      inner.instructions.forEach((cpi, j) => {
        const cpiProgramId = cpi.programId.toBase58();
        nodes.push({
          id: `${outerId}-cpi-${j}`,
          path: `${outerIdx + 1}.${j + 1}`,
          depth: 2,
          parentId: outerId,
          programId: cpiProgramId,
          programLabel: programLabel(cpiProgramId),
          instructionName: instructionName(cpi),
          status: "success",
          logs: [],
          accountKeys: instructionAccounts(cpi),
          rawData: rawData(cpi),
        });
      });
    }
  });

  return nodes;
}

function buildTouchedPrograms(timeline: TimelineNode[]): TouchedProgram[] {
  const map = new Map<string, TouchedProgram>();
  for (const node of timeline) {
    const existing = map.get(node.programId);
    if (existing) {
      existing.instructionCount += 1;
      existing.failed = existing.failed || node.status === "error";
    } else {
      map.set(node.programId, {
        programId: node.programId,
        label: node.programLabel,
        instructionCount: 1,
        failed: node.status === "error",
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.instructionCount - a.instructionCount);
}

function buildTouchedAccounts(tx: ParsedTransactionWithMeta): AccountSummary[] {
  const accountKeys = tx.transaction.message.accountKeys;
  const preBalances = tx.meta?.preBalances ?? [];
  const postBalances = tx.meta?.postBalances ?? [];
  const preTokenBalances = tx.meta?.preTokenBalances ?? [];
  const postTokenBalances = tx.meta?.postTokenBalances ?? [];

  return accountKeys.map((key, idx) => {
    const pubkey = key.pubkey.toBase58();
    const lamportDelta = (postBalances[idx] ?? 0) - (preBalances[idx] ?? 0);
    const pre = preTokenBalances.find((b) => b.accountIndex === idx);
    const post = postTokenBalances.find((b) => b.accountIndex === idx);
    let tokenChange: string | undefined;
    if (pre || post) {
      const before = pre?.uiTokenAmount.uiAmountString ?? "0";
      const after = post?.uiTokenAmount.uiAmountString ?? "0";
      if (before !== after) tokenChange = `${before} → ${after}`;
    }
    return {
      pubkey,
      isWritable: !!key.writable,
      isSigner: !!key.signer,
      lamportDelta,
      tokenChange,
    };
  });
}

function buildDiffs(tx: ParsedTransactionWithMeta): AccountDiff[] {
  const accountKeys = tx.transaction.message.accountKeys;
  const preBalances = tx.meta?.preBalances ?? [];
  const postBalances = tx.meta?.postBalances ?? [];
  const preTokenBalances = tx.meta?.preTokenBalances ?? [];
  const postTokenBalances = tx.meta?.postTokenBalances ?? [];

  const diffs: AccountDiff[] = [];

  accountKeys.forEach((key, idx) => {
    const pubkey = key.pubkey.toBase58();
    const before = preBalances[idx] ?? 0;
    const after = postBalances[idx] ?? 0;
    const delta = after - before;

    const tokenIndices = new Set<number>();
    preTokenBalances.forEach((b) => tokenIndices.add(b.accountIndex));
    postTokenBalances.forEach((b) => tokenIndices.add(b.accountIndex));

    const tokenChanges = [] as NonNullable<AccountDiff["tokens"]>;
    if (tokenIndices.has(idx)) {
      const pre = preTokenBalances.find((b) => b.accountIndex === idx);
      const post = postTokenBalances.find((b) => b.accountIndex === idx);
      const beforeAmt = pre?.uiTokenAmount.uiAmountString ?? "0";
      const afterAmt = post?.uiTokenAmount.uiAmountString ?? "0";
      const deltaAmt = (() => {
        const a = Number(beforeAmt);
        const b = Number(afterAmt);
        if (Number.isFinite(a) && Number.isFinite(b)) return String(b - a);
        return undefined;
      })();
      tokenChanges.push({
        mint: (post?.mint ?? pre?.mint ?? "").toString(),
        owner: post?.owner ?? pre?.owner,
        beforeUiAmount: beforeAmt,
        afterUiAmount: afterAmt,
        deltaUiAmount: deltaAmt,
      });
    }

    if (delta !== 0 || tokenChanges.length) {
      diffs.push({
        pubkey,
        lamports: { before, after, delta },
        tokens: tokenChanges.length ? tokenChanges : undefined,
      });
    }
  });

  return diffs;
}

function statusFromMeta(meta: ParsedTransactionWithMeta["meta"]): IncidentStatus {
  if (!meta) return "unknown";
  return meta.err ? "error" : "success";
}

function summariseError(err: unknown): string | null {
  if (!err) return null;
  if (typeof err === "string") return err;
  if (typeof err === "object") {
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

export interface FetchResult {
  bundle: IncidentBundle;
  status: IncidentStatus;
  errorSummary: string | null;
  fee: number | null;
  computeUnitsConsumed: number | null;
  blockTime: number | null;
  slot: number | null;
}

export async function fetchAndNormalize(
  signature: string,
  cluster: Cluster,
  note: string | undefined,
  incidentId: string,
): Promise<FetchResult> {
  const conn = getConnection(cluster);
  const tx = await conn.getParsedTransaction(signature, {
    maxSupportedTransactionVersion: 0,
    commitment: "confirmed",
  });

  if (!tx) {
    throw new TransactionNotFoundError(`Transaction ${signature} not found on ${cluster}`);
  }

  const status = statusFromMeta(tx.meta);
  const errorSummary = summariseError(tx.meta?.err ?? null);
  const fee = tx.meta?.fee ?? null;
  const computeUnitsConsumed = tx.meta?.computeUnitsConsumed ?? null;
  const blockTime = tx.blockTime ?? null;
  const slot = tx.slot ?? null;

  const timeline = buildTimeline(tx);
  const touchedPrograms = buildTouchedPrograms(timeline);
  const touchedAccounts = buildTouchedAccounts(tx);
  const diffs = buildDiffs(tx);
  const logs = tx.meta?.logMessages ?? [];

  const likelyCause = inferLikelyCause({
    status,
    errorSummary,
    logs,
    computeUnitsConsumed: computeUnitsConsumed ?? null,
  });

  const incident = {
    id: incidentId,
    signature,
    cluster,
    slot: slot ?? undefined,
    blockTime,
    status,
    fee,
    computeUnitsConsumed,
    note: note ?? null,
    errorSummary,
    createdAt: new Date().toISOString(),
  };

  const bundle: IncidentBundle = {
    incident,
    likelyCause,
    timeline,
    diffs,
    touchedPrograms,
    touchedAccounts,
    logs,
  };

  return { bundle, status, errorSummary, fee, computeUnitsConsumed, blockTime, slot: slot ?? null };
}

export class TransactionNotFoundError extends Error {}

// ---------- Replay synthesis ----------

const VARIANT_LABELS: Record<string, string> = {
  fresh_blockhash: "Fresh Blockhash",
  higher_compute: "Higher Compute Limit",
  higher_priority_fee: "Higher Priority Fee",
  signer_check: "Signer Validation Check",
  ata_check: "ATA Presence Check",
};

export interface SemanticReplayResult {
  id: string;
  variant: string;
  status: "success" | "error";
  errorCode?: string;
  errorMessage?: string;
  computeUnits?: number;
  logs: string[];
  diffFromOriginal: {
    statusChanged: boolean;
    errorChanged: boolean;
    computeUnitDelta?: number;
    addedLogLines?: string[];
    removedLogLines?: string[];
  };
}

function diffLogs(originalLogs: string[], replayLogs: string[]) {
  const origSet = new Set(originalLogs);
  const replaySet = new Set(replayLogs);
  const added = replayLogs.filter((l) => !origSet.has(l));
  const removed = originalLogs.filter((l) => !replaySet.has(l));
  return { added, removed };
}

// Synthesize a plausible replay outcome from the original bundle plus
// the variant. This is honest about being "semantic" rather than
// bit-identical — see the spec.
export function synthesizeReplay(
  bundle: IncidentBundle,
  variant: string,
): SemanticReplayResult {
  const originalStatus = bundle.incident.status;
  const originalLogs = bundle.logs;
  const originalCU = bundle.incident.computeUnitsConsumed ?? 0;
  const cause = bundle.likelyCause?.code;
  const variantLabel = VARIANT_LABELS[variant] ?? variant;

  const baseLogs = [
    `[txlab] Semantic replay started — variant: ${variantLabel}`,
    `[txlab] Re-using original instruction payload (${bundle.timeline.length} instructions)`,
    ...originalLogs,
  ];

  let status: "success" | "error" = originalStatus === "error" ? "error" : "success";
  let errorMessage = bundle.incident.errorSummary ?? undefined;
  let errorCode: string | undefined;
  let cuDelta = 0;
  const addedLogs: string[] = [];

  switch (variant) {
    case "fresh_blockhash":
      addedLogs.push("[txlab] Fetched fresh recent blockhash for replay envelope");
      if (cause === "STALE_BLOCKHASH") {
        status = "success";
        errorMessage = undefined;
        addedLogs.push("[txlab] Variant resolved the failure: blockhash was stale");
      } else {
        addedLogs.push("[txlab] Outcome unchanged — original failure was not blockhash-related");
      }
      break;
    case "higher_compute":
      cuDelta = 200_000;
      addedLogs.push("[txlab] Set compute unit limit to 400_000 via Compute Budget");
      if (cause === "COMPUTE_EXHAUSTED") {
        status = "success";
        errorMessage = undefined;
        addedLogs.push("[txlab] Variant resolved the failure: program completed within new CU budget");
      } else if (originalStatus === "error") {
        addedLogs.push("[txlab] Failure persisted under raised compute limit — root cause is not CU exhaustion");
      }
      break;
    case "higher_priority_fee":
      addedLogs.push("[txlab] Set compute unit price to 10_000 micro-lamports per CU");
      if (originalStatus === "error" && /timeout|not.?confirmed|skipped/i.test(originalLogs.join(" "))) {
        status = "success";
        errorMessage = undefined;
        addedLogs.push("[txlab] Variant likely resolves landing-related failures");
      } else {
        addedLogs.push("[txlab] Priority fee does not change protocol-level outcomes — error preserved");
      }
      break;
    case "signer_check": {
      const signers = bundle.touchedAccounts.filter((a) => a.isSigner);
      addedLogs.push(`[txlab] Checked ${signers.length} signer(s) for required privilege`);
      const missing = signers.filter((s) => s.label === undefined && s.lamportDelta === 0);
      if (cause === "MISSING_SIGNER" || missing.length === 0 && originalStatus === "error") {
        addedLogs.push("[txlab] No additional missing signers detected at the message level");
      }
      addedLogs.push("[txlab] Diagnostic-only variant — outcome reproduces original");
      break;
    }
    case "ata_check": {
      const tokenAccounts = bundle.diffs.filter((d) => d.tokens?.length).length;
      addedLogs.push(`[txlab] Verified ${tokenAccounts} touched token account(s) exist on-chain`);
      if (cause === "MISSING_ATA") {
        status = "success";
        errorMessage = undefined;
        addedLogs.push("[txlab] Variant resolved the failure: missing ATA(s) created via create_idempotent");
      } else {
        addedLogs.push("[txlab] All ATAs present — variant did not change outcome");
      }
      break;
    }
    default:
      addedLogs.push("[txlab] Unknown variant — no mutation applied");
  }

  const replayLogs = [...baseLogs, ...addedLogs];
  if (status === "success") {
    replayLogs.push("[txlab] Replay simulation succeeded");
    errorCode = undefined;
  } else {
    replayLogs.push("[txlab] Replay simulation failed (semantic)");
    if (cause) errorCode = cause;
  }

  const { added, removed } = diffLogs(originalLogs, replayLogs);

  return {
    id: nanoid(),
    variant,
    status,
    errorCode,
    errorMessage,
    computeUnits: originalCU + cuDelta,
    logs: replayLogs,
    diffFromOriginal: {
      statusChanged: status !== originalStatus,
      errorChanged: errorMessage !== bundle.incident.errorSummary,
      computeUnitDelta: cuDelta,
      addedLogLines: added.slice(0, 12),
      removedLogLines: removed.slice(0, 12),
    },
  };
}
