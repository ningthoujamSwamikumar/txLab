// Renders an incident bundle (plus optional replay history) into one of
// three export formats: JSON, Markdown summary, or a GitHub issue draft.

import type { IncidentBundle } from "./incidentTypes";
import type { SemanticReplayResult } from "./solanaService";

export interface ExportOptions {
  includeRawLogs: boolean;
  includeAccountSnapshots: boolean;
  includeReplays: boolean;
}

export interface ExportInput {
  bundle: IncidentBundle;
  replays: SemanticReplayResult[];
  options: ExportOptions;
}

function shortSig(sig: string) {
  return `${sig.slice(0, 8)}…${sig.slice(-8)}`;
}

function formatLamports(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return `${n.toLocaleString()} lamports (${(n / 1_000_000_000).toFixed(6)} SOL)`;
}

export function renderJson(input: ExportInput): string {
  const { bundle, replays, options } = input;
  const cleaned: Record<string, unknown> = {
    incident: bundle.incident,
    likelyCause: bundle.likelyCause,
    timeline: bundle.timeline.map((n) => ({
      ...n,
      logs: options.includeRawLogs ? n.logs : n.logs.slice(0, 3),
    })),
    touchedPrograms: bundle.touchedPrograms,
  };
  if (options.includeAccountSnapshots) {
    cleaned.diffs = bundle.diffs;
    cleaned.touchedAccounts = bundle.touchedAccounts;
  } else {
    cleaned.touchedAccounts = bundle.touchedAccounts.map((a) => ({
      pubkey: a.pubkey,
      isSigner: a.isSigner,
      isWritable: a.isWritable,
    }));
  }
  if (options.includeRawLogs) cleaned.logs = bundle.logs;
  if (options.includeReplays) cleaned.replays = replays;
  return JSON.stringify(cleaned, null, 2);
}

export function renderMarkdown(input: ExportInput): string {
  const { bundle, replays, options } = input;
  const { incident, likelyCause, touchedPrograms, timeline } = bundle;
  const lines: string[] = [];

  lines.push(`# Incident: ${shortSig(incident.signature)}`);
  lines.push("");
  lines.push(`- **Cluster**: \`${incident.cluster}\``);
  lines.push(`- **Status**: \`${incident.status}\``);
  lines.push(`- **Slot**: ${incident.slot ?? "—"}`);
  if (incident.blockTime) {
    lines.push(`- **Block time**: ${new Date(incident.blockTime * 1000).toISOString()}`);
  }
  lines.push(`- **Fee**: ${formatLamports(incident.fee ?? null)}`);
  lines.push(`- **Compute units consumed**: ${incident.computeUnitsConsumed?.toLocaleString() ?? "—"}`);
  if (incident.note) lines.push(`- **Note**: ${incident.note}`);
  if (incident.errorSummary) lines.push(`- **Error**: \`${incident.errorSummary}\``);
  lines.push("");

  if (likelyCause) {
    lines.push(`## Likely cause: ${likelyCause.title}`);
    lines.push(`Confidence: \`${(likelyCause.confidence * 100).toFixed(0)}%\` · Code: \`${likelyCause.code}\``);
    lines.push("");
    if (likelyCause.description) {
      lines.push(likelyCause.description);
      lines.push("");
    }
    if (likelyCause.evidence.length) {
      lines.push("Evidence:");
      for (const e of likelyCause.evidence) lines.push(`- \`${e}\``);
      lines.push("");
    }
    if (likelyCause.suggestedVariant) {
      lines.push(`Suggested replay variant: \`${likelyCause.suggestedVariant}\``);
      lines.push("");
    }
  }

  lines.push(`## Touched programs (${touchedPrograms.length})`);
  for (const p of touchedPrograms) {
    lines.push(`- \`${p.programId}\`${p.label ? ` — ${p.label}` : ""} · ${p.instructionCount} ix${p.failed ? " · **failed**" : ""}`);
  }
  lines.push("");

  lines.push(`## Timeline (${timeline.length} nodes)`);
  for (const n of timeline) {
    const indent = "  ".repeat(n.depth - 1);
    const head = `${indent}- [${n.path}] \`${n.programId.slice(0, 8)}…\`${n.programLabel ? ` (${n.programLabel})` : ""}${n.instructionName ? ` · ${n.instructionName}` : ""} · ${n.status}`;
    lines.push(head);
    if (n.error?.message) lines.push(`${indent}  - error: \`${n.error.message}\``);
  }
  lines.push("");

  if (options.includeAccountSnapshots && bundle.diffs.length) {
    lines.push(`## State diff (${bundle.diffs.length} accounts changed)`);
    for (const d of bundle.diffs) {
      lines.push(`- \`${d.pubkey}\``);
      if (d.lamports) {
        lines.push(`  - lamports: ${d.lamports.before} → ${d.lamports.after} (Δ ${d.lamports.delta})`);
      }
      if (d.tokens?.length) {
        for (const t of d.tokens) {
          lines.push(`  - token \`${t.mint.slice(0, 8)}…\`: ${t.beforeUiAmount} → ${t.afterUiAmount}`);
        }
      }
    }
    lines.push("");
  }

  if (options.includeReplays && replays.length) {
    lines.push(`## Replay variants (${replays.length})`);
    for (const r of replays) {
      lines.push(`### ${r.variant} · ${r.status}`);
      if (r.errorMessage) lines.push(`- error: \`${r.errorMessage}\``);
      lines.push(`- compute units: ${r.computeUnits ?? "—"}`);
      lines.push(`- status changed: ${r.diffFromOriginal.statusChanged}`);
      lines.push("");
    }
  }

  if (options.includeRawLogs) {
    lines.push("## Raw logs");
    lines.push("```");
    for (const l of bundle.logs) lines.push(l);
    lines.push("```");
  }

  return lines.join("\n");
}

export function renderGithubIssue(input: ExportInput): string {
  const { bundle } = input;
  const { incident, likelyCause } = bundle;
  const title = likelyCause
    ? `[incident] ${likelyCause.title} on ${incident.cluster} (${shortSig(incident.signature)})`
    : `[incident] Unclassified failure on ${incident.cluster} (${shortSig(incident.signature)})`;

  const body = [
    `**Title**: ${title}`,
    "",
    "## Summary",
    `Transaction \`${incident.signature}\` failed on \`${incident.cluster}\` at slot \`${incident.slot ?? "?"}\`.`,
    "",
    "## What we know",
    `- Status: \`${incident.status}\``,
    `- Error: ${incident.errorSummary ? `\`${incident.errorSummary}\`` : "—"}`,
    `- Compute units consumed: ${incident.computeUnitsConsumed?.toLocaleString() ?? "—"}`,
    `- Fee: ${formatLamports(incident.fee ?? null)}`,
    "",
  ];

  if (likelyCause) {
    body.push("## Likely cause");
    body.push(`**${likelyCause.title}** — confidence ${(likelyCause.confidence * 100).toFixed(0)}%`);
    if (likelyCause.description) {
      body.push("");
      body.push(likelyCause.description);
    }
    if (likelyCause.evidence.length) {
      body.push("");
      body.push("Evidence:");
      for (const e of likelyCause.evidence) body.push(`- \`${e}\``);
    }
    if (likelyCause.suggestedVariant) {
      body.push("");
      body.push(`Next step: replay with variant \`${likelyCause.suggestedVariant}\``);
    }
    body.push("");
  }

  body.push("## Reproducer");
  body.push("Open in TxLab and replay:");
  body.push("```");
  body.push(`txlab import --signature ${incident.signature} --cluster ${incident.cluster}`);
  body.push("```");

  return body.join("\n");
}

export function renderExport(format: "json" | "md" | "github", input: ExportInput) {
  const sigSlug = input.bundle.incident.signature.slice(0, 12);
  switch (format) {
    case "json":
      return { content: renderJson(input), filename: `incident-${sigSlug}.json` };
    case "md":
      return { content: renderMarkdown(input), filename: `incident-${sigSlug}.md` };
    case "github":
      return { content: renderGithubIssue(input), filename: `incident-${sigSlug}-github.md` };
  }
}
