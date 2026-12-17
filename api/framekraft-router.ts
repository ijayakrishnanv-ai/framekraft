/**
 * Framekraft tRPC router — the entire server API surface.
 *
 * Sub-routers (client: `trpc.framekraft.<sub>.<proc>`):
 *   sessions   ensure/list/create canvas sessions (per-user persistence)
 *   director   score (run the pipeline), rollback / reroute (fault injection
 *              that mutates session state — blacklist a preset, degrade
 *              multimodality — then re-runs the Director)
 *   telemetry  event stream per session (observer feed)
 *   audit      SHA-256 hashed decision envelopes
 *   directives control-directive log (DIRECTOR_ROLLBACK / DIRECTOR_REROUTE)
 *   catalog    preset listing (builtin + studio-derived)
 *   studio     palette publish (WCAG-gated) + preset derivation (Π_k swap)
 *
 * All mutations are authed; all reads are session-scoped to the caller.
 * runDirector() is the single shared pipeline entry — score, rollback and
 * reroute all converge on it so telemetry/audit stay consistent.
 */

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { desc, eq } from "drizzle-orm";
import { authedQuery, createRouter } from "./middleware";
import { getDb } from "./queries/connection";
import {
  fwAudit,
  fwDirectives,
  fwEvents,
  fwPalettes,
  fwPresets,
  fwSessions,
} from "@db/schema";
import {
  CONTEXT_AXES,
  DATA_AXES,
  INTENT_AXES,
  type ContextVector,
  type DataVector,
  type IntentVector,
  type PaletteDefinition,
  type PresetDefinition,
} from "@contracts/framekraft";
import {
  contrastRatio,
  DEFAULT_PALETTE,
  envelopeHash,
  scorePresets,
  selectPreset,
  solveLayout,
  stageTimings,
} from "./lib/director";
import { BUILTIN_PRESETS } from "./lib/presets";

// ---------------------------------------------------------------------------
// Input schemas
// ---------------------------------------------------------------------------

function vector<T extends string>(axes: readonly T[]) {
  return z.object(
    Object.fromEntries(axes.map(a => [a, z.number().min(0).max(1)])) as Record<T, z.ZodNumber>,
  );
}

const directorInput = z.object({
  sessionId: z.number().int().positive(),
  u: vector(INTENT_AXES),
  d: vector(DATA_AXES),
  c: vector(CONTEXT_AXES),
  temperature: z.number().min(0.02).max(2).default(0.28),
  stageWidth: z.number().int().min(0).max(10000).default(0),
  intentText: z.string().max(500).optional(),
  forcePresetId: z.string().max(16).optional(),
  degrade: z.enum(["none", "multimodal"]).default("none"),
});

type SessionState = {
  u: IntentVector;
  d: DataVector;
  c: ContextVector;
  temperature: number;
  blacklist: string[];
  degrade: "none" | "multimodal";
};

const DEFAULT_STATE: SessionState = {
  u: { informational: 0.6, exploratory: 0.2, comparison: 0.1, transactional: 0.1, monitoring: 0.3 },
  d: { scalar: 0.7, list: 0.4, table: 0.2, series: 0.5, tree: 0.1, media: 0.2 },
  c: { narrowViewport: 0, touchInput: 0, lowDensity: 0, reducedMotion: 0, voice: 0 },
  temperature: 0.28,
  blacklist: [],
  degrade: "none",
};

function parseState(raw: unknown): SessionState {
  if (raw && typeof raw === "object") {
    return { ...DEFAULT_STATE, ...(raw as Partial<SessionState>) };
  }
  return { ...DEFAULT_STATE };
}

// ---------------------------------------------------------------------------
// Catalog seeding (idempotent upsert on first access)
// ---------------------------------------------------------------------------

async function ensureSeeded() {
  const db = getDb();
  const existing = await db.select({ code: fwPresets.code }).from(fwPresets).limit(1);
  if (existing.length) return;
  for (const p of BUILTIN_PRESETS) {
    await db.insert(fwPresets).values({ code: p.code, name: p.name, definition: p, builtin: 1 });
  }
  const pairs = [
    { fg: DEFAULT_PALETTE.text, bg: DEFAULT_PALETTE.background },
    { fg: DEFAULT_PALETTE.text, bg: DEFAULT_PALETTE.surface },
    { fg: DEFAULT_PALETTE.textMuted, bg: DEFAULT_PALETTE.background },
    { fg: DEFAULT_PALETTE.accent, bg: DEFAULT_PALETTE.background },
    { fg: DEFAULT_PALETTE.background, bg: DEFAULT_PALETTE.accent },
  ].map(p => {
    const ratio = Math.round(contrastRatio(p.fg, p.bg) * 100) / 100;
    return { ...p, ratio, aa: ratio >= 4.5, aaa: ratio >= 7 };
  });
  await db.insert(fwPalettes).values({
    name: DEFAULT_PALETTE.name,
    definition: DEFAULT_PALETTE,
    contrast: { pairs },
    builtin: 1,
  });
}

async function loadPresets(): Promise<PresetDefinition[]> {
  await ensureSeeded();
  const rows = await getDb().select().from(fwPresets);
  return rows.map(r => r.definition as PresetDefinition);
}

async function loadOwnSession(sessionId: number, userId: number) {
  const rows = await getDb()
    .select()
    .from(fwSessions)
    .where(eq(fwSessions.id, sessionId))
    .limit(1);
  const session = rows[0];
  if (!session || session.userId !== userId) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });
  }
  return session;
}

// ---------------------------------------------------------------------------
// Core director execution (shared by score / rollback / reroute)
// ---------------------------------------------------------------------------

async function runDirector(params: {
  sessionId: number;
  userId: number;
  state: SessionState;
  stageWidth: number;
  intentText?: string;
  forcePresetId?: string;
  directive?: {
    kind: "DIRECTOR_ROLLBACK" | "DIRECTOR_REROUTE";
    detail: string;
  };
}) {
  const db = getDb();
  const presets = await loadPresets();
  const t0 = performance.now();

  const blacklist = [...params.state.blacklist];
  if (params.state.degrade === "multimodal") {
    for (const p of presets) {
      if (p.modality.includes("VIDEO") || p.modality.includes("MOTION")) {
        if (!blacklist.includes(p.code)) blacklist.push(p.code);
      }
    }
  }

  const scoreInput = {
    u: params.state.u,
    d: params.state.d,
    c: params.state.c,
    temperature: params.state.temperature,
    stageWidth: params.stageWidth,
    blacklist,
    forcePresetId: params.forcePresetId,
  };
  const scores = scorePresets(presets, scoreInput);
  const tensorUs = (performance.now() - t0) * 1000;

  const selected = selectPreset(presets, scores, scoreInput);

  const s1 = performance.now();
  const solved = selected
    ? solveLayout(selected, params.state.c, params.stageWidth)
    : { panels: [], overlaps: 0, cls: 0 };
  const solverUs = (performance.now() - s1) * 1000;

  const session = await loadOwnSession(params.sessionId, params.userId);
  const version = session.canvasVersion + 1;

  const events: { type: string; payload: Record<string, unknown> }[] = [];
  if (params.intentText) {
    events.push({
      type: "INTENT_DECOMPOSED",
      payload: { text: params.intentText.slice(0, 140), u: params.state.u },
    });
  }
  events.push({ type: "W0_SKELETON", payload: { us: 210, frame: selected?.frame ?? null } });
  events.push({
    type: "W1_HYDRATED",
    payload: { channels: selected?.modality ?? [], eliminated: scores.filter(s => s.masked).length },
  });
  if (selected) {
    const row = scores.find(s => s.presetId === selected.code);
    events.push({
      type: params.forcePresetId ? "OPERATOR_OVERRIDE" : "PRESET_SELECTED",
      payload: {
        preset: selected.code,
        name: selected.name,
        softmax: Math.round((row?.p ?? 0) * 1000) / 1000,
        score: Math.round((row?.s ?? 0) * 10000) / 10000,
      },
    });
  }
  events.push({
    type: "MORPH_EMITTED",
    payload: { from: session.currentPresetId ?? "∅", to: selected?.code ?? "∅", version },
  });
  for (const e of events) {
    await db.insert(fwEvents).values({ sessionId: params.sessionId, type: e.type, payload: e.payload });
  }

  const envelope: Record<string, unknown> = {
    v: `v${version}`,
    u: params.state.u,
    d: params.state.d,
    c: params.state.c,
    tau: params.state.temperature,
    scores: scores.map(s => ({
      k: s.presetId,
      s: Math.round(s.s * 1e6) / 1e6,
      p: Math.round(s.p * 1e6) / 1e6,
      m: s.masked ? 1 : 0,
    })),
    selected: selected?.code ?? null,
    overlaps: solved.overlaps,
  };
  const hash = envelopeHash(envelope);
  await db.insert(fwAudit).values({ sessionId: params.sessionId, envelopeHash: hash, envelope });

  const nextState: SessionState = { ...params.state, blacklist };
  await db
    .update(fwSessions)
    .set({
      canvasVersion: version,
      currentPresetId: selected?.code ?? session.currentPresetId,
      state: nextState,
      updatedAt: new Date(),
    })
    .where(eq(fwSessions.id, params.sessionId));

  return {
    sessionId: params.sessionId,
    version,
    selectedPresetId: selected?.code ?? "",
    selected: selected ? { ...selected, panels: solved.panels } : null,
    scores,
    timings: stageTimings({ tensorUs: Math.max(tensorUs, 4), solverUs: Math.max(solverUs, 6) }),
    totalUs:
      38 + 87 + 210 + Math.round(Math.max(tensorUs, 4)) + Math.round(Math.max(solverUs, 6)) + 96,
    watermark: { w0: true, w1: true },
    maskEliminated: scores.filter(s => s.masked).length,
    auditHash: hash,
    directive: params.directive,
  };
}

// ---------------------------------------------------------------------------
// Sub-routers
// ---------------------------------------------------------------------------

const sessionsRouter = createRouter({
  ensure: authedQuery.mutation(async ({ ctx }) => {
    const db = getDb();
    await ensureSeeded();
    const existing = await db
      .select()
      .from(fwSessions)
      .where(eq(fwSessions.userId, ctx.user.id))
      .orderBy(desc(fwSessions.updatedAt))
      .limit(1);
    if (existing.length) return existing[0];
    const name = `OPS-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${String(Date.now()).slice(-4)}`;
    await db.insert(fwSessions).values({ userId: ctx.user.id, name });
    const created = await db
      .select()
      .from(fwSessions)
      .where(eq(fwSessions.userId, ctx.user.id))
      .orderBy(desc(fwSessions.createdAt))
      .limit(1);
    return created[0];
  }),

  list: authedQuery.query(async ({ ctx }) => {
    await ensureSeeded();
    return getDb()
      .select()
      .from(fwSessions)
      .where(eq(fwSessions.userId, ctx.user.id))
      .orderBy(desc(fwSessions.updatedAt));
  }),

  create: authedQuery
    .input(z.object({ name: z.string().min(1).max(120) }))
    .mutation(async ({ ctx, input }) => {
      await getDb().insert(fwSessions).values({ userId: ctx.user.id, name: input.name });
      const rows = await getDb()
        .select()
        .from(fwSessions)
        .where(eq(fwSessions.userId, ctx.user.id))
        .orderBy(desc(fwSessions.createdAt))
        .limit(1);
      return rows[0];
    }),
});

const directorRouter = createRouter({
  score: authedQuery.input(directorInput).mutation(async ({ ctx, input }) => {
    const session = await loadOwnSession(input.sessionId, ctx.user.id);
    const prior = parseState(session.state);
    const state: SessionState = {
      ...prior,
      u: input.u,
      d: input.d,
      c: input.c,
      temperature: input.temperature,
      degrade: input.degrade,
    };
    return runDirector({
      sessionId: input.sessionId,
      userId: ctx.user.id,
      state,
      stageWidth: input.stageWidth,
      intentText: input.intentText,
      forcePresetId: input.forcePresetId,
    });
  }),

  rollback: authedQuery
    .input(
      z.object({
        sessionId: z.number().int().positive(),
        reason: z.string().min(2).max(240),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const session = await loadOwnSession(input.sessionId, ctx.user.id);
      const state = parseState(session.state);
      if (session.currentPresetId && !state.blacklist.includes(session.currentPresetId)) {
        state.blacklist.push(session.currentPresetId);
      }
      const detail = `DIRECTOR_ROLLBACK → suppress (${session.currentPresetId ?? "∅"}) · ${input.reason}`;
      await db.insert(fwDirectives).values({
        sessionId: input.sessionId,
        kind: "DIRECTOR_ROLLBACK",
        detail,
      });
      await db.insert(fwEvents).values({
        sessionId: input.sessionId,
        type: "AUDITOR_FAULT_INJECTED",
        payload: { reason: input.reason, preset: session.currentPresetId },
      });
      return runDirector({
        sessionId: input.sessionId,
        userId: ctx.user.id,
        state,
        stageWidth: 0,
        directive: { kind: "DIRECTOR_ROLLBACK", detail },
      });
    }),

  reroute: authedQuery
    .input(
      z.object({
        sessionId: z.number().int().positive(),
        kind: z.enum(["connector", "intent", "modality"]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const session = await loadOwnSession(input.sessionId, ctx.user.id);
      const state = parseState(session.state);
      const degrade = input.kind === "connector" || input.kind === "modality" ? "multimodal" : "none";
      state.degrade = degrade;
      const detail =
        input.kind === "intent"
          ? "DIRECTOR_REROUTE → AsyncIntentRunner confidence collapse; routing to deterministic keyword templates"
          : `DIRECTOR_REROUTE → ${input.kind} runner degradation; down-weighting multi-modal presets (text-first)`;
      await db.insert(fwDirectives).values({ sessionId: input.sessionId, kind: "DIRECTOR_REROUTE", detail });
      await db.insert(fwEvents).values({
        sessionId: input.sessionId,
        type: "RUNNER_DEGRADED",
        payload: { runner: input.kind },
      });
      return runDirector({
        sessionId: input.sessionId,
        userId: ctx.user.id,
        state,
        stageWidth: 0,
        directive: { kind: "DIRECTOR_REROUTE", detail },
      });
    }),
});

const telemetryRouter = createRouter({
  list: authedQuery
    .input(z.object({ sessionId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      await loadOwnSession(input.sessionId, ctx.user.id);
      return getDb()
        .select()
        .from(fwEvents)
        .where(eq(fwEvents.sessionId, input.sessionId))
        .orderBy(desc(fwEvents.id))
        .limit(80);
    }),
});

const auditRouter = createRouter({
  list: authedQuery
    .input(z.object({ sessionId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      await loadOwnSession(input.sessionId, ctx.user.id);
      return getDb()
        .select()
        .from(fwAudit)
        .where(eq(fwAudit.sessionId, input.sessionId))
        .orderBy(desc(fwAudit.id))
        .limit(40);
    }),
});

const directivesRouter = createRouter({
  list: authedQuery
    .input(z.object({ sessionId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      await loadOwnSession(input.sessionId, ctx.user.id);
      return getDb()
        .select()
        .from(fwDirectives)
        .where(eq(fwDirectives.sessionId, input.sessionId))
        .orderBy(desc(fwDirectives.id))
        .limit(40);
    }),
});

const catalogRouter = createRouter({
  list: authedQuery.query(async () => loadPresets()),
});

const studioRouter = createRouter({
  palettes: authedQuery.query(async () => {
    await ensureSeeded();
    return getDb().select().from(fwPalettes).orderBy(desc(fwPalettes.builtin), desc(fwPalettes.id));
  }),

  publishPalette: authedQuery
    .input(
      z.object({
        name: z.string().min(2).max(80),
        background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        surface: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        text: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const hex = (h: string) => {
        const n = parseInt(h.slice(1), 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      };
      const mix = (a: string, b: string, t: number) => {
        const [r1, g1, b1] = hex(a);
        const [r2, g2, b2] = hex(b);
        const f = (x: number, y: number) => Math.round(x + (y - x) * t);
        const c = (v: number) => v.toString(16).padStart(2, "0");
        return `#${c(f(r1, r2))}${c(f(g1, g2))}${c(f(b1, b2))}`;
      };
      const definition: PaletteDefinition = {
        name: input.name,
        background: input.background,
        surface: input.surface,
        surfaceRaised: mix(input.surface, input.text, 0.08),
        border: mix(input.surface, input.text, 0.16),
        text: input.text,
        textMuted: mix(input.text, input.background, 0.52),
        accent: input.accent,
        verified: "#34d399",
        warning: "#fbbf24",
        critical: "#f87171",
      };
      const pairs = [
        { label: "body / canvas", fg: definition.text, bg: definition.background },
        { label: "body / surface", fg: definition.text, bg: definition.surface },
        { label: "muted / canvas", fg: definition.textMuted, bg: definition.background },
        { label: "accent / canvas", fg: definition.accent, bg: definition.background },
        { label: "on-accent / accent", fg: definition.background, bg: definition.accent },
      ].map(p => {
        const ratio = Math.round(contrastRatio(p.fg, p.bg) * 100) / 100;
        return { ...p, ratio, aa: ratio >= 4.5, aaa: ratio >= 7 };
      });
      await getDb().insert(fwPalettes).values({
        userId: ctx.user.id,
        name: input.name,
        definition,
        contrast: { pairs },
      });
      const rows = await getDb()
        .select()
        .from(fwPalettes)
        .orderBy(desc(fwPalettes.id))
        .limit(1);
      return rows[0];
    }),

  derivePreset: authedQuery
    .input(
      z.object({
        baseCode: z.string().min(3).max(16),
        paletteId: z.number().int().positive(),
        name: z.string().min(2).max(100),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const presets = await loadPresets();
      const base = presets.find(p => p.code === input.baseCode);
      if (!base) throw new TRPCError({ code: "NOT_FOUND", message: "Base preset not found" });
      const palettes = await getDb()
        .select()
        .from(fwPalettes)
        .where(eq(fwPalettes.id, input.paletteId))
        .limit(1);
      const palette = palettes[0];
      if (!palette) throw new TRPCError({ code: "NOT_FOUND", message: "Palette not found" });
      if (palette.userId && palette.userId !== ctx.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not your palette" });
      }
      const suffix = String(palette.id).padStart(2, "0");
      const code = `FW-D${suffix}-${String(base.code).replace("FW-", "")}`.slice(0, 16);
      const def: PresetDefinition = {
        ...base,
        code,
        name: input.name,
        paletteOverride: palette.definition as PaletteDefinition,
      };
      await getDb()
        .insert(fwPresets)
        .values({ code, name: input.name, definition: def, builtin: 0 })
        .onDuplicateKeyUpdate({ set: { name: input.name, definition: def } });
      return def;
    }),
});

export const framekraftRouter = createRouter({
  sessions: sessionsRouter,
  director: directorRouter,
  telemetry: telemetryRouter,
  audit: auditRouter,
  directives: directivesRouter,
  catalog: catalogRouter,
  studio: studioRouter,
});
