import { Router, type IRouter } from "express";
import { db, incidentsTable, replayRunsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

import { programLabel } from "../lib/programs";
import type { IncidentBundle } from "../lib/incidentTypes";

const router: IRouter = Router();

router.get("/stats", async (_req, res) => {
  const totalsRow = await db
    .select({
      totalIncidents: sql<number>`count(*)::int`,
    })
    .from(incidentsTable);

  const replayTotalsRow = await db
    .select({
      totalReplays: sql<number>`count(*)::int`,
    })
    .from(replayRunsTable);

  // Aggregate error breakdown from incidents.likelyCause.code (stored in
  // the bundle JSONB) — we read raw rows then collapse in JS to avoid
  // committing to a brittle JSON path operator across PG versions.
  const incidents = await db
    .select({
      bundle: incidentsTable.bundle,
      status: incidentsTable.status,
    })
    .from(incidentsTable);

  const codeCounts = new Map<string, number>();
  const programCounts = new Map<string, { count: number; label?: string }>();

  for (const row of incidents) {
    const bundle = row.bundle as IncidentBundle;
    if (row.status === "error") {
      const code = bundle.likelyCause?.code ?? "UNCLASSIFIED";
      codeCounts.set(code, (codeCounts.get(code) ?? 0) + 1);
    }
    for (const p of bundle.touchedPrograms ?? []) {
      const existing = programCounts.get(p.programId);
      if (existing) existing.count += 1;
      else programCounts.set(p.programId, { count: 1, label: p.label ?? programLabel(p.programId) });
    }
  }

  res.json({
    totalIncidents: totalsRow[0]?.totalIncidents ?? 0,
    totalReplays: replayTotalsRow[0]?.totalReplays ?? 0,
    errorBreakdown: Array.from(codeCounts.entries())
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count),
    topPrograms: Array.from(programCounts.entries())
      .map(([programId, v]) => ({ programId, label: v.label, count: v.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
  });
});

export default router;
