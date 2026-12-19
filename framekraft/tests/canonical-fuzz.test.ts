/**
 * canonicalStringify fuzz — the function every envelope hash depends on.
 *
 * If it is not total (throws only where intended) and not stable (same value,
 * same string, every time), the whole audit chain is built on sand.
 */
import { describe, expect, it } from "vitest";
import { canonicalStringify } from "../src/core/envelope";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function randomValue(rand: () => number, depth = 0): unknown {
  const pick = rand();
  if (depth > 3 || pick < 0.25) {
    const scalars = [0, -0, 1, -1, 1e21, -1e-7, 0.1 + 0.2, "s", "", true, false, null];
    return scalars[Math.floor(rand() * scalars.length)];
  }
  if (pick < 0.5) {
    return Array.from({ length: Math.floor(rand() * 4) }, () => randomValue(rand, depth + 1));
  }
  const obj: Record<string, unknown> = {};
  const keys = ["b", "a", "z", "0", "Ünïcode", ""];
  for (let i = 0; i < Math.floor(rand() * 4); i++) {
    obj[keys[Math.floor(rand() * keys.length)]] = randomValue(rand, depth + 1);
  }
  return obj;
}

describe("canonicalStringify", () => {
  it("is stable across repeated calls and key insertion order", () => {
    const rand = rng(99);
    for (let i = 0; i < 200; i++) {
      const value = randomValue(rand);
      const once = canonicalStringify(value);
      expect(canonicalStringify(value)).toBe(once);
      expect(() => JSON.parse(once)).not.toThrow();
    }
    expect(canonicalStringify({ b: 1, a: 2 })).toBe(canonicalStringify({ a: 2, b: 1 }));
  });

  it("refuses non-finite numbers instead of silently hashing null", () => {
    expect(() => canonicalStringify({ v: Number.NaN })).toThrow();
    expect(() => canonicalStringify({ v: Number.POSITIVE_INFINITY })).toThrow();
    expect(() => canonicalStringify([Number.NEGATIVE_INFINITY])).toThrow();
  });
});
