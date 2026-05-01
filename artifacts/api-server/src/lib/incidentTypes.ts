// Internal types for incident bundles. These mirror the OpenAPI schema
// shapes (IncidentBundle, TimelineNode, AccountDiff, etc.) but live here
// so the route handlers and Solana fetcher can share a single source of
// truth without round-tripping through Zod on every call.

export type IncidentStatus = "success" | "error" | "unknown";
export type Cluster = "mainnet-beta" | "devnet" | "testnet";

export interface LikelyCause {
  code: string;
  title: string;
  description?: string;
  confidence: number;
  evidence: string[];
  suggestedVariant?: string;
}

export interface TimelineError {
  code?: string;
  message?: string;
}

export interface TimelineNode {
  id: string;
  path: string;
  depth: number;
  parentId?: string;
  programId: string;
  programLabel?: string;
  instructionName?: string;
  status: "success" | "error" | "unknown";
  error?: TimelineError;
  computeUnits?: number;
  logs: string[];
  accountKeys: string[];
  rawData?: string;
}

export interface TouchedProgram {
  programId: string;
  label?: string;
  instructionCount: number;
  failed?: boolean;
}

export interface AccountSummary {
  pubkey: string;
  label?: string;
  isWritable: boolean;
  isSigner: boolean;
  owner?: string;
  lamportDelta?: number;
  tokenChange?: string;
}

export interface LamportDiff {
  before: number;
  after: number;
  delta: number;
}

export interface TokenDiff {
  mint: string;
  owner?: string;
  beforeUiAmount?: string;
  afterUiAmount?: string;
  deltaUiAmount?: string;
}

export interface DecodedField {
  path: string;
  before?: string;
  after?: string;
}

export interface AccountDiff {
  pubkey: string;
  label?: string;
  owner?: string;
  executable?: boolean;
  lamports?: LamportDiff;
  tokens?: TokenDiff[];
  decodedFields?: DecodedField[];
}

export interface IncidentSummary {
  id: string;
  signature: string;
  cluster: Cluster;
  slot?: number;
  blockTime?: number | null;
  status: IncidentStatus;
  fee?: number | null;
  computeUnitsConsumed?: number | null;
  note?: string | null;
  errorSummary?: string | null;
  createdAt: string;
}

export interface IncidentBundle {
  incident: IncidentSummary;
  likelyCause?: LikelyCause;
  timeline: TimelineNode[];
  diffs: AccountDiff[];
  touchedPrograms: TouchedProgram[];
  touchedAccounts: AccountSummary[];
  logs: string[];
}
