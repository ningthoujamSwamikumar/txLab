import { Router, type IRouter } from "express";
import { db, incidentsTable, replayRunsTable } from "@workspace/db";
import { ImportIncidentBody } from "@workspace/api-zod";
import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { isCluster, type Cluster } from "../lib/clusters";
import {
  fetchAndNormalize,
  TransactionNotFoundError,
} from "../lib/solanaService";
import { renderExport } from "../lib/exporters";
import type { IncidentBundle } from "../lib/incidentTypes";
import type { SemanticReplayResult } from "../lib/solanaService";

const router: IRouter = Router();

function summaryFromRow(row: typeof incidentsTable.$inferSelect) {
  return {
    id: row.id,
    signature: row.signature,
    cluster: row.cluster as Cluster,
    slot: row.slot ?? undefined,
    blockTime: row.blockTime,
    status: row.status as "success" | "error" | "unknown",
    fee: row.fee,
    computeUnitsConsumed: row.computeUnitsConsumed ?? null,
    note: row.note,
    errorSummary: row.errorSummary,
    createdAt: row.createdAt.toISOString(),
  };
}

router.get("/incidents", async (_req, res) => {
  const rows = await db
    .select()
    .from(incidentsTable)
    .orderBy(desc(incidentsTable.createdAt))
    .limit(20);

  res.json(rows.map(summaryFromRow));
});

router.post("/incidents/import", async (req, res) => {
  const parsed = ImportIncidentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid request body",
      details: parsed.error.message,
    });
    return;
  }

  const { signature, cluster, note } = parsed.data;
  if (!isCluster(cluster)) {
    res.status(400).json({ error: `Invalid cluster: ${cluster}` });
    return;
  }

  // Reuse an existing incident for the same signature+cluster so the
  // workspace doesn't accumulate dupes when users re-import a sample.
  const existing = await db
    .select()
    .from(incidentsTable)
    .where(eq(incidentsTable.signature, signature))
    .limit(5);
  const sameCluster = existing.find((e) => e.cluster === cluster);
  if (sameCluster) {
    res.json(summaryFromRow(sameCluster));
    return;
  }

  const id = nanoid();
  try {
    const result = await fetchAndNormalize(signature, cluster, note, id);
    await db.insert(incidentsTable).values({
      id,
      signature,
      cluster,
      slot: result.slot ?? null,
      blockTime: result.blockTime ?? null,
      status: result.status,
      fee: result.fee ?? null,
      computeUnitsConsumed: result.computeUnitsConsumed ?? null,
      note: note ?? null,
      errorSummary: result.errorSummary,
      bundle: result.bundle,
    });
    res.json(result.bundle.incident);
  } catch (err) {
    if (err instanceof TransactionNotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "Incident import failed");
    res.status(500).json({
      error: "Failed to fetch transaction from Solana RPC",
      details: err instanceof Error ? err.message : String(err),
    });
  }
});

router.get("/incidents/:id", async (req, res) => {
  const { id } = req.params;
  const rows = await db.select().from(incidentsTable).where(eq(incidentsTable.id, id)).limit(1);
  const row = rows[0];
  if (!row) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }
  const bundle = row.bundle as IncidentBundle;
  // Refresh the incident summary inside the bundle so DB-side updates
  // propagate to clients.
  bundle.incident = summaryFromRow(row);
  res.json(bundle);
});

router.get("/incidents/:id/export", async (req, res) => {
  const { id } = req.params;
  const format = req.query.format;
  if (format !== "json" && format !== "md" && format !== "github") {
    res.status(400).json({ error: "Invalid format. Use json, md, or github." });
    return;
  }

  const rows = await db.select().from(incidentsTable).where(eq(incidentsTable.id, id)).limit(1);
  const row = rows[0];
  if (!row) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }
  const bundle = row.bundle as IncidentBundle;
  bundle.incident = summaryFromRow(row);

  const replayRows = await db
    .select()
    .from(replayRunsTable)
    .where(eq(replayRunsTable.incidentId, id))
    .orderBy(desc(replayRunsTable.createdAt));

  const replays: SemanticReplayResult[] = replayRows.map((r) => ({
    id: r.id,
    variant: r.variant,
    status: r.status as "success" | "error",
    errorCode: r.errorCode ?? undefined,
    errorMessage: r.errorMessage ?? undefined,
    computeUnits: r.computeUnits ?? undefined,
    logs: r.logs,
    diffFromOriginal: r.diffFromOriginal as SemanticReplayResult["diffFromOriginal"],
  }));

  const options = {
    includeRawLogs: req.query.includeRawLogs === "true",
    includeAccountSnapshots: req.query.includeAccountSnapshots === "true",
    includeReplays: req.query.includeReplays === "true",
  };

  const { content, filename } = renderExport(format, { bundle, replays, options });

  res.json({ format, filename, content });
});

export default router;
