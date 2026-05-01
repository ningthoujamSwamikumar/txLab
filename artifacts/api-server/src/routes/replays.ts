import { Router, type IRouter } from "express";
import { db, incidentsTable, replayRunsTable } from "@workspace/db";
import { CreateReplayBody } from "@workspace/api-zod";
import { desc, eq } from "drizzle-orm";

import { synthesizeReplay } from "../lib/solanaService";
import type { IncidentBundle } from "../lib/incidentTypes";

const router: IRouter = Router();

function rowToReplayRun(row: typeof replayRunsTable.$inferSelect) {
  return {
    id: row.id,
    incidentId: row.incidentId,
    variant: row.variant,
    status: row.status,
    error:
      row.errorCode || row.errorMessage
        ? { code: row.errorCode ?? undefined, message: row.errorMessage ?? undefined }
        : undefined,
    computeUnits: row.computeUnits ?? undefined,
    logs: row.logs,
    diffFromOriginal: row.diffFromOriginal,
    createdAt: row.createdAt.toISOString(),
  };
}

router.get("/incidents/:id/replays", async (req, res) => {
  const { id } = req.params;
  const rows = await db
    .select()
    .from(replayRunsTable)
    .where(eq(replayRunsTable.incidentId, id))
    .orderBy(desc(replayRunsTable.createdAt));
  res.json(rows.map(rowToReplayRun));
});

router.post("/incidents/:id/replays", async (req, res) => {
  const { id } = req.params;
  const parsed = CreateReplayBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body", details: parsed.error.message });
    return;
  }

  const incidentRows = await db
    .select()
    .from(incidentsTable)
    .where(eq(incidentsTable.id, id))
    .limit(1);
  const incidentRow = incidentRows[0];
  if (!incidentRow) {
    res.status(404).json({ error: "Incident not found" });
    return;
  }

  const bundle = incidentRow.bundle as IncidentBundle;
  const replay = synthesizeReplay(bundle, parsed.data.variant);

  const inserted = await db
    .insert(replayRunsTable)
    .values({
      id: replay.id,
      incidentId: id,
      variant: replay.variant,
      status: replay.status,
      errorCode: replay.errorCode ?? null,
      errorMessage: replay.errorMessage ?? null,
      computeUnits: replay.computeUnits ?? null,
      logs: replay.logs,
      diffFromOriginal: replay.diffFromOriginal,
    })
    .returning();

  res.json(rowToReplayRun(inserted[0]));
});

export default router;
