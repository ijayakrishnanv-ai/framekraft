/**
 * Framekraft — the data engine.
 *
 * A DataSource turns a descriptor into the two things the kernel and the props
 * need: a topology vector and a record map keyed by contentKey.
 *
 * The contract, and the reason it is an interface rather than a convention:
 *
 *   1. It is ASYNC. Real sources are (a query, a fetch, a cursor).
 *   2. It returns TOPOLOGY, not just records. The six data axes are a property
 *      of the data's shape, so the source is the only thing that can know them
 *      without a human hand-typing six floats.
 *   3. It is a SECURITY BOUNDARY. Implementations live server-side; the client
 *      receives `{ topology, records }`, never a connection string, never a
 *      query, never credentials.
 *   4. Its output is CAPTURED. The decision is sealed over the resolved
 *      vectors, so replay re-runs the kernel from sealed vectors and never
 *      calls the source again.
 */

import type { ContextVector, DataVector, IntentVector } from "../core/types";

export interface DataDescriptor {
  intent: IntentVector;
  context: ContextVector;
  /** Optional route/query hint the source may use. Never a raw query string. */
  query?: string;
}

export interface DataResult {
  topology: DataVector;
  records: Record<string, unknown>;
  /** Provenance — recorded in the envelope so a decision names its origin. */
  source: string;
  version: string;
}

export interface DataSource {
  readonly id: string;
  readonly version: string;
  resolve(descriptor: DataDescriptor): Promise<DataResult>;
}

/** A source over records already in memory — the literal `data` map. */
export function staticSource(
  records: Record<string, unknown>,
  options: { id?: string; topology?: Partial<DataVector> } = {},
): DataSource {
  const id = options.id ?? "static";
  return {
    id,
    version: "1.0.0",
    async resolve() {
      return {
        topology: { ...deriveTopology(records), ...options.topology },
        records,
        source: id,
        version: "1.0.0",
      };
    },
  };
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Derive the six data axes from the shape of a record map.
 *
 * This is the smallest honest version of "the data engine classifies incoming
 * data": it looks at what each record IS and scores the axes accordingly.
 * A real adapter (SQL, Mongo, a matrix store) replaces this with the result
 * schema it already knows — but the contract is the same, and the output is
 * still a DataVector.
 */
export function deriveTopology(records: Record<string, unknown>): DataVector {
  const d: DataVector = { scalar: 0, list: 0, table: 0, series: 0, tree: 0, media: 0 };
  const entries = Object.values(records);
  if (!entries.length) return d;

  let maxRows = 1;
  for (const value of entries) {
    if (Array.isArray(value)) maxRows = Math.max(maxRows, value.length);
    else if (isPlainObject(value)) {
      if (Array.isArray(value.rows)) maxRows = Math.max(maxRows, value.rows.length);
      if (Array.isArray(value.items)) maxRows = Math.max(maxRows, value.items.length);
    }
  }
  const bulk = (n: number) => clamp(n / Math.max(4, maxRows));

  for (const value of entries) {
    if (typeof value === "string" || typeof value === "number") {
      d.scalar = Math.max(d.scalar, 1);
      continue;
    }
    if (Array.isArray(value)) {
      const first = value[0];
      if (Array.isArray(first)) d.table = Math.max(d.table, bulk(value.length));
      else if (typeof first === "number") d.series = Math.max(d.series, bulk(value.length));
      else if (isPlainObject(first) && "value" in first) d.series = Math.max(d.series, bulk(value.length));
      else d.list = Math.max(d.list, bulk(value.length));
      continue;
    }
    if (isPlainObject(value)) {
      if (Array.isArray(value.columns) && Array.isArray(value.rows)) {
        d.table = Math.max(d.table, bulk(value.rows.length));
      } else if (Array.isArray(value.bars)) {
        d.series = Math.max(d.series, bulk(value.bars.length));
      } else if (Array.isArray(value.series)) {
        d.series = Math.max(d.series, bulk(value.series.length));
      } else if (Array.isArray(value.items)) {
        d.list = Math.max(d.list, bulk(value.items.length));
      }
      if (Array.isArray(value.steps)) d.tree = Math.max(d.tree, bulk(value.steps.length));
      if (typeof value.url === "string" || typeof value.src === "string") d.media = Math.max(d.media, 1);
      if (isPlainObject(value.children)) d.tree = Math.max(d.tree, 0.6);
      if ("value" in value && Object.keys(value).length <= 4) d.scalar = Math.max(d.scalar, 0.8);
    }
  }
  return d;
}
