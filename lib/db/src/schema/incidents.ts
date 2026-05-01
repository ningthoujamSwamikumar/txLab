import { pgTable, text, integer, bigint, timestamp, jsonb, index } from "drizzle-orm/pg-core";

export const incidentsTable = pgTable(
  "incidents",
  {
    id: text("id").primaryKey(),
    signature: text("signature").notNull(),
    cluster: text("cluster").notNull(),
    slot: bigint("slot", { mode: "number" }),
    blockTime: bigint("block_time", { mode: "number" }),
    status: text("status").notNull(),
    fee: bigint("fee", { mode: "number" }),
    computeUnitsConsumed: integer("compute_units_consumed"),
    note: text("note"),
    errorSummary: text("error_summary"),
    bundle: jsonb("bundle").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("incidents_signature_cluster_idx").on(t.signature, t.cluster),
    index("incidents_created_at_idx").on(t.createdAt),
  ],
);

export type IncidentRow = typeof incidentsTable.$inferSelect;
export type InsertIncidentRow = typeof incidentsTable.$inferInsert;

export const replayRunsTable = pgTable(
  "replay_runs",
  {
    id: text("id").primaryKey(),
    incidentId: text("incident_id")
      .notNull()
      .references(() => incidentsTable.id, { onDelete: "cascade" }),
    variant: text("variant").notNull(),
    status: text("status").notNull(),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    computeUnits: integer("compute_units"),
    logs: jsonb("logs").notNull().$type<string[]>(),
    diffFromOriginal: jsonb("diff_from_original").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("replay_runs_incident_id_idx").on(t.incidentId)],
);

export type ReplayRunRow = typeof replayRunsTable.$inferSelect;
export type InsertReplayRunRow = typeof replayRunsTable.$inferInsert;
