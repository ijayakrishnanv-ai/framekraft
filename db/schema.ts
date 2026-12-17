/**
 * Framekraft persistence model (Drizzle / MySQL).
 *
 *   users        platform auth (Kimi OAuth)
 *   fw_sessions  canvas sessions; `state` JSON carries last director input +
 *                auditor blacklist (fault injection) — the Director's memory.
 *   fw_events    telemetry: INTENT_DECOMPOSED, W0_SKELETON, W1_HYDRATED,
 *                PRESET_SELECTED, MORPH_EMITTED, RUNNER_DEGRADED, ...
 *   fw_audit     one row per Director run: full input envelope + SHA-256 hash
 *   fw_directives operator-injected control directives (rollback / reroute)
 *   fw_presets   preset definitions (JSON), builtin flag, idempotent seed
 *   fw_palettes  published palette containers (Prop Engine Π_k)
 *
 * FK columns to serial() PKs are bigint unsigned — MySQL allows only one
 * auto-increment column per table and rejects signed/unsigned FK mismatches.
 * NEVER `db:push --force` (auto-accepts destructive changes); fix schema and
 * re-push instead. Migrations live in ./migrations for production.
 */

import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  int,
  tinyint,
  json,
  bigint,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ---------------------------------------------------------------------------
// Framekraft prototype tables
// ---------------------------------------------------------------------------

export const fwSessions = mysqlTable("fw_sessions", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  canvasVersion: int("canvasVersion").notNull().default(0),
  currentPresetId: varchar("currentPresetId", { length: 16 }),
  /** Last director input + auditor blacklist, JSON-encoded session state. */
  state: json("state"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const fwEvents = mysqlTable("fw_events", {
  id: serial("id").primaryKey(),
  sessionId: bigint("sessionId", { mode: "number", unsigned: true }).notNull(),
  type: varchar("type", { length: 64 }).notNull(),
  payload: json("payload"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const fwAudit = mysqlTable("fw_audit", {
  id: serial("id").primaryKey(),
  sessionId: bigint("sessionId", { mode: "number", unsigned: true }).notNull(),
  envelopeHash: varchar("envelopeHash", { length: 64 }).notNull(),
  envelope: json("envelope"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const fwDirectives = mysqlTable("fw_directives", {
  id: serial("id").primaryKey(),
  sessionId: bigint("sessionId", { mode: "number", unsigned: true }).notNull(),
  kind: mysqlEnum("kind", ["DIRECTOR_ROLLBACK", "DIRECTOR_REROUTE"]).notNull(),
  detail: text("detail"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const fwPresets = mysqlTable("fw_presets", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 16 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  definition: json("definition").notNull(),
  builtin: tinyint("builtin").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const fwPalettes = mysqlTable("fw_palettes", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }),
  name: varchar("name", { length: 160 }).notNull(),
  definition: json("definition").notNull(),
  contrast: json("contrast"),
  builtin: tinyint("builtin").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type FwSession = typeof fwSessions.$inferSelect;
export type FwEvent = typeof fwEvents.$inferSelect;
export type FwAudit = typeof fwAudit.$inferSelect;
export type FwDirective = typeof fwDirectives.$inferSelect;
export type FwPreset = typeof fwPresets.$inferSelect;
export type FwPalette = typeof fwPalettes.$inferSelect;
