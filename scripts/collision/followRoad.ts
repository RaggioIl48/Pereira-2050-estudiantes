import type { BodySpec } from "../../src/domain/collision/body";
import type { RoadLevels } from "../../src/domain/collision/roadLevels";
import type { Road } from "../../src/domain/types";
import type { WalkWorld } from "../../src/domain/walk";

// A perfect driver: steers the body along a road's centre line (or a lane offset from it) in short
// steps, with the real collision core, and records what the body did. Shared by the diagnosis, the
// pilot tests and the debug evidence.

export interface FollowSample {
  station: number;
  x: number;
  z: number;
  y: number;
  /** The road's own carriageway height there. */
  own: number;
  contacts: number;
  /** Kinds of the solids touched (building, parapet, structure…). */
  touched: string[];
  steppedInto: boolean;
}

export interface FollowReport {
  roadId: string;
  samples: FollowSample[];
  /** Largest height change between two consecutive samples, and where. */
  maxRiseM: number;
  maxRiseAt?: number;
  /** Largest change of the road's own profile between samples (a step in the geometry itself). */
  maxOwnRiseM: number;
  /** Metres where the body was more than 0.5 m off its road's level. */
  offLevelM: number;
  /** Stations where the body met a solid or a step on its own carriageway. */
  blockedAt: number[];
  /** What stopped it at each of those stations: solid kinds, or "step" for a surface out of reach. */
  blockedBy: string[];
}

export function followRoad(world: WalkWorld, levels: RoadLevels, road: Road, body: BodySpec,
  { stepM = 0.5, laneOffsetM = 0, reverse = false } = {}): FollowReport {
  const nodes = reverse ? [...road.nodes].reverse() : road.nodes;
  const points: { x: number; z: number; s: number; hx: number; hz: number }[] = [];
  let s = 0;
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1].position, b = nodes[i].position;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-6) continue;
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len;
    for (let d = 0; d < len; d += stepM) {
      // Right of the direction of travel: (−uz, ux).
      points.push({ x: a.x + ux * d - uz * laneOffsetM, z: a.z + uz * d + ux * laneOffsetM, s: s + d, hx: ux, hz: uz });
    }
    s += len;
  }
  const samples: FollowSample[] = [];
  const blockedAt: number[] = [];
  const blockedBy: string[] = [];
  if (points.length < 2) return { roadId: road.id, samples, maxRiseM: 0, maxOwnRiseM: 0, offLevelM: 0, blockedAt, blockedBy };
  let state = { x: points[0].x, z: points[0].z, y: levels.heightOnRoad(road.id, points[0].x, points[0].z)!, heading: Math.atan2(points[0].hx, points[0].hz) };
  let blocked = false;
  for (let k = 1; k < points.length; k++) {
    const p = points[k];
    if (blocked) {
      // Resume past the obstruction to measure the rest of the road.
      state = { x: p.x, z: p.z, y: levels.heightOnRoad(road.id, p.x, p.z)!, heading: Math.atan2(p.hx, p.hz) };
      blocked = false;
      continue;
    }
    const heading = Math.atan2(p.hx, p.hz);
    const move = world.move(body, { ...state, heading }, p.x - state.x, p.z - state.z, stepM / 10);
    state = { ...move.state, heading };
    const own = levels.heightOnRoad(road.id, state.x, state.z)!;
    const stuck = Math.hypot(state.x - p.x, state.z - p.z) > stepM * 0.5;
    const touched = [...new Set(move.contacts.map((c) => c.kind ?? "solid"))];
    samples.push({ station: p.s, x: state.x, z: state.z, y: state.y, own, contacts: move.contacts.length, touched, steppedInto: move.steppedInto });
    if (stuck) {
      blockedAt.push(+p.s.toFixed(1));
      blockedBy.push(touched.length ? touched.join("+") : move.steppedInto ? "step" : "unknown");
      blocked = true;
    }
  }
  let maxRiseM = 0, maxRiseAt: number | undefined, maxOwnRiseM = 0, offLevel = 0;
  for (let k = 1; k < samples.length; k++) {
    const rise = Math.abs(samples[k].y - samples[k - 1].y);
    if (rise > maxRiseM) {
      maxRiseM = rise;
      maxRiseAt = samples[k].station;
    }
    maxOwnRiseM = Math.max(maxOwnRiseM, Math.abs(samples[k].own - samples[k - 1].own));
  }
  for (const sample of samples) if (Math.abs(sample.y - sample.own) > 0.5) offLevel += stepM;
  return { roadId: road.id, samples, maxRiseM, maxRiseAt, maxOwnRiseM, offLevelM: offLevel, blockedAt, blockedBy };
}
