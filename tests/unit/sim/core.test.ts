import { describe, expect, it } from "vitest";
import { SECONDS_PER_TICK, SIM_SCHEMA_VERSION, TICKS_PER_DAY } from "../../../src/sim/constants";
import { getClock } from "../../../src/sim/clock";
import { nextRandom, randomInt } from "../../../src/sim/rng";
import { createInitialState, hashSimState, stepSimulation } from "../../../src/sim/step";
import type { SimSystem } from "../../../src/sim/types";

describe("simulation core (F4-T1 contract)", () => {
  it("keeps the engine constants", () => {
    expect(SECONDS_PER_TICK).toBe(2);
    expect(TICKS_PER_DAY).toBe(43200);
    expect(SIM_SCHEMA_VERSION).toBe(1);
  });

  it("starts on day 1 at 06:00 and changes day at midnight", () => {
    expect(getClock(0)).toEqual({ day: 1, hour: 6, minute: 0, minuteOfDay: 360 });
    expect(getClock(32400)).toEqual({ day: 2, hour: 0, minute: 0, minuteOfDay: 0 });
    expect(getClock(43200)).toEqual({ day: 2, hour: 6, minute: 0, minuteOfDay: 360 });
  });

  it("draws a fixed mulberry32 sequence and bounded integers", () => {
    let state = 42;
    const values: number[] = [];
    for (let i = 0; i < 3; i++) {
      const r = nextRandom(state);
      values.push(r.value);
      state = r.rngState;
    }
    // mulberry32(42): the published reference sequence starts 0.6011037519.
    expect(values.map((v) => v.toFixed(8))).toEqual(["0.60110375", "0.44829056", "0.85246579"]);
    for (let i = 0, s = 7; i < 200; i++) {
      const r = randomInt(s, 3, 5);
      expect(r.value).toBeGreaterThanOrEqual(3);
      expect(r.value).toBeLessThanOrEqual(5);
      s = r.rngState;
    }
  });

  it("steps without mutating, runs systems every N ticks, and is deterministic", () => {
    const random: SimSystem = {
      name: "random", everyTicks: 3,
      run: (_world, state) => ({ ...state, rngState: nextRandom(state.rngState).rngState }),
    };
    const initial = createInitialState(9);
    const frozen = JSON.stringify(initial);
    const next = stepSimulation({ projectHash: "p" }, initial, [random]);
    expect(JSON.stringify(initial)).toBe(frozen);
    expect(next.tick).toBe(1);
    expect(next.rngState).toBe(initial.rngState);
    const run = () => {
      let s = createInitialState(9);
      for (let i = 0; i < 10000; i++) s = stepSimulation({ projectHash: "p" }, s, [random]);
      return hashSimState(s);
    };
    expect(run()).toBe(run());
    expect(hashSimState({ tick: 1, seed: 2, rngState: 3, simSchemaVersion: 1 }))
      .toBe(hashSimState({ simSchemaVersion: 1, rngState: 3, seed: 2, tick: 1 }));
  });
});
