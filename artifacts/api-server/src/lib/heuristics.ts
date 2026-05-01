// Lightweight pattern-matching heuristics that produce a "likely cause"
// hint from a normalized incident bundle. Returns undefined when nothing
// confidently matches.

import type { LikelyCause } from "./incidentTypes";

interface HeuristicInput {
  status: "success" | "error" | "unknown";
  errorSummary: string | null;
  logs: string[];
  computeUnitsConsumed: number | null;
}

const RULES: Array<{
  code: string;
  title: string;
  description: string;
  suggestedVariant?: string;
  match: (input: HeuristicInput) => string[] | null;
  baseConfidence: number;
}> = [
  {
    code: "INSUFFICIENT_FUNDS",
    title: "Insufficient lamports / token balance",
    description:
      "The transaction failed because the source account did not hold enough lamports or token amount to satisfy the requested transfer.",
    match: (input) => {
      const evidence = input.logs.filter((l) =>
        /(insufficient (?:funds|lamports)|0x1$|InsufficientFundsForRent|amount.*greater than balance)/i.test(l),
      );
      return evidence.length ? evidence : null;
    },
    baseConfidence: 0.85,
  },
  {
    code: "MISSING_ATA",
    title: "Associated Token Account missing",
    description:
      "An instruction referenced an Associated Token Account (ATA) that does not exist on-chain. Create the ATA first or use create_idempotent.",
    suggestedVariant: "ata_check",
    match: (input) => {
      const evidence = input.logs.filter((l) =>
        /(could not find account|account.*not.*initialized|InvalidAccountData|associated token|create.*ATA)/i.test(l),
      );
      return evidence.length ? evidence : null;
    },
    baseConfidence: 0.7,
  },
  {
    code: "MISSING_SIGNER",
    title: "Required signer missing",
    description:
      "An instruction required a signer that was not present in the transaction's signature set, or a PDA-derived authority did not match.",
    suggestedVariant: "signer_check",
    match: (input) => {
      const evidence = input.logs.filter((l) =>
        /(missing required signature|signer privilege escalated|MissingRequiredSignature|0xbc4)/i.test(l),
      );
      return evidence.length ? evidence : null;
    },
    baseConfidence: 0.78,
  },
  {
    code: "COMPUTE_EXHAUSTED",
    title: "Compute budget exhausted",
    description:
      "The transaction exceeded its compute unit allocation. Try raising the compute unit limit via the Compute Budget program.",
    suggestedVariant: "higher_compute",
    match: (input) => {
      const evidence = input.logs.filter((l) =>
        /(exceeded.*(?:CUs|compute|maximum.*compute)|consumed.*of.*compute|ComputationalBudgetExceeded)/i.test(l),
      );
      const summary = (input.errorSummary ?? "").toLowerCase();
      if (summary.includes("computationalbudgetexceeded") || summary.includes("computational budget")) {
        evidence.push(`Tx error: ${input.errorSummary}`);
      }
      if (input.computeUnitsConsumed && input.computeUnitsConsumed >= 195_000) {
        evidence.push(`Consumed ${input.computeUnitsConsumed.toLocaleString()} CUs — near the 200k default limit`);
      }
      return evidence.length ? evidence : null;
    },
    baseConfidence: 0.9,
  },
  {
    code: "STALE_BLOCKHASH",
    title: "Blockhash not found / expired",
    description:
      "The recent blockhash referenced by the transaction has expired before it could land. Retry with a fresh blockhash.",
    suggestedVariant: "fresh_blockhash",
    match: (input) => {
      const text = `${input.errorSummary ?? ""} ${input.logs.join(" ")}`.toLowerCase();
      const hits: string[] = [];
      if (/blockhash.?not.?found|blockhashnotfound|expired/.test(text)) {
        hits.push(input.errorSummary || "BlockhashNotFound");
      }
      return hits.length ? hits : null;
    },
    baseConfidence: 0.92,
  },
  {
    code: "SLIPPAGE_VIOLATED",
    title: "Slippage / price condition violated",
    description:
      "A swap or limit order failed because the realized price exceeded the configured tolerance.",
    match: (input) => {
      const evidence = input.logs.filter((l) =>
        /(slippage|min.*out|price impact|out.*amount.*less than)/i.test(l),
      );
      return evidence.length ? evidence : null;
    },
    baseConfidence: 0.72,
  },
  {
    code: "WRONG_OWNER",
    title: "Account owner mismatch",
    description:
      "An instruction expected an account to be owned by a specific program, but it was owned by something else.",
    match: (input) => {
      const evidence = input.logs.filter((l) =>
        /(IllegalOwner|incorrect program id|owner does not match|InvalidAccountOwner|0x4)/i.test(l),
      );
      return evidence.length ? evidence : null;
    },
    baseConfidence: 0.7,
  },
  {
    code: "ACCOUNT_NOT_INITIALIZED",
    title: "Account not initialized",
    description:
      "The transaction touched an account before it had been initialized, or with the wrong discriminator.",
    match: (input) => {
      const evidence = input.logs.filter((l) =>
        /(uninitialized|AccountNotInitialized|account.*does not exist|0xbbf|0xbc5)/i.test(l),
      );
      return evidence.length ? evidence : null;
    },
    baseConfidence: 0.7,
  },
  {
    code: "CUSTOM_PROGRAM_ERROR",
    title: "Custom program error",
    description:
      "The program returned a custom error code. Cross-reference the program's IDL or error definitions for the exact meaning.",
    match: (input) => {
      const evidence = input.logs.filter((l) =>
        /custom program error|0x[0-9a-f]+/i.test(l) && /failed/i.test(l),
      );
      return evidence.length ? evidence.slice(0, 4) : null;
    },
    baseConfidence: 0.55,
  },
];

export function inferLikelyCause(input: HeuristicInput): LikelyCause | undefined {
  if (input.status !== "error") return undefined;

  const matches: LikelyCause[] = [];
  for (const rule of RULES) {
    const evidence = rule.match(input);
    if (evidence && evidence.length) {
      matches.push({
        code: rule.code,
        title: rule.title,
        description: rule.description,
        confidence: rule.baseConfidence,
        evidence: evidence.slice(0, 4),
        suggestedVariant: rule.suggestedVariant,
      });
    }
  }

  if (matches.length === 0) {
    // Still surface a low-confidence generic hint so the UI is not empty.
    return {
      code: "UNKNOWN_FAILURE",
      title: "Unclassified failure",
      description:
        "TxLab could not match this failure to a known pattern. Inspect the timeline and logs manually.",
      confidence: 0.2,
      evidence: input.errorSummary ? [input.errorSummary] : [],
    };
  }

  matches.sort((a, b) => b.confidence - a.confidence);
  return matches[0];
}
