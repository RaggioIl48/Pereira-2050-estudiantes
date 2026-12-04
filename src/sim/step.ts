import { SIM_SCHEMA_VERSION } from "./constants";
import type { SimState, SimSystem, SimWorld } from "./types";

export function createInitialState(seed: number): SimState {
  return { simSchemaVersion: SIM_SCHEMA_VERSION, seed, rngState: seed | 0, tick: 0 };
}

/** First tick + 1; then, with the new tick, each system whose period divides it, in list order. */
export function stepSimulation(world: SimWorld, state: SimState, systems: readonly SimSystem[]): SimState {
  let next: SimState = { ...state, tick: state.tick + 1 };
  for (const system of systems) {
    if (next.tick % system.everyTicks === 0) next = system.run(world, next);
  }
  return next;
}

function sortedJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(sortedJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${sortedJson((value as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** FNV-1a, 32 bits, over JSON with sorted keys. */
export function hashSimState(state: SimState): string {
  let hash = 0x811c9dc5;
  for (const char of sortedJson(state)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
