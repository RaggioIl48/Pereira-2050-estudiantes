// Corridor metrics shared by the audit script and the regression tests: the longitudinal profile of
// Avenida Circunvalar as the vehicle drives it (the drawn pavement), its grades, dips and steps, the
// height spread at its junctions and the clearance between carriageways and building footprints.
import { createTriangleSurface, WALKABLE_ROAD_KINDS } from "../../../src/domain/collision/meshSurface";
import { worldFootprint } from "../../../src/domain/geometry/footprint";
import type { StreetSurface } from "../../../src/domain/geometry/gradeProfile";
import { buildJunctionPavement } from "../../../src/domain/geometry/junctionPavement";
import { buildPilotStreetPlan, withClippedStreets } from "../../../src/domain/geometry/pilotStreetPlan";
import { CIRCUNVALAR_CORRIDOR_ROAD_IDS } from "../../../src/domain/world/circunvalarCorridor";
import { buildRoadMesh } from "../../../src/domain/geometry/roadMesh";
import type { RoadSurface } from "../../../src/domain/geometry/roadSurface";
import type { GroundFn } from "../../../src/domain/terrain";
import type { Building, Junction, Road, Vec2, WorldBounds } from "../../../src/domain/types";

export interface ProfileStation {
  s: number;
  x: number;
  z: number;
  roadId: string;
  rawGround: number;
  ground: number;
  /** Analytic carriageway height (graded profile or levelled profile). */
  profileY: number;
  /** Drawn pavement under the centreline, nearest the previous station: what the wheels touch. */
  wheelY: number;
}

export interface CorridorChain {
  roads: Road[];
  /** Whether each road runs along the chain (true) or against it. */
  forward: boolean[];
}

export function orderChain(roadsById: ReadonlyMap<string, Road>, ids: readonly string[]): CorridorChain {
  const roads = ids.map((id) => {
    const road = roadsById.get(id);
    if (!road) throw new Error(`Corridor road ${id} is missing`);
    return road;
  });
  const forward = roads.map((road, i) => {
    const first = road.nodes[0].position, last = road.nodes[road.nodes.length - 1].position;
    const next = roads[i + 1], prev = roads[i - 1];
    const ref = next ? [next.nodes[0].position, next.nodes[next.nodes.length - 1].position]
      : [prev.nodes[0].position, prev.nodes[prev.nodes.length - 1].position];
    const dist = (p: Vec2) => Math.min(...ref.map((q) => Math.hypot(p.x - q.x, p.z - q.z)));
    return next ? dist(last) <= dist(first) : dist(first) <= dist(last);
  });
  return { roads, forward };
}

/**
 * The drawn pavement as RoadsLayer builds it: with the Circunvalar pilot plan (approaches clipped to the
 * graded carriageway, once the street kit is loaded) and the opt-in junction crossings.
 */
export function pavementSurface(roads: readonly Road[], decks: ReadonlyMap<string, number>, groundAt: GroundFn,
  streets: StreetSurface, levelled: RoadSurface, network?: { roads: readonly Road[]; junctions: readonly Junction[] }) {
  const pilot = network && withClippedStreets(buildPilotStreetPlan(network.roads, network.junctions, streets),
    network.roads, network.junctions, CIRCUNVALAR_CORRIDOR_ROAD_IDS, streets);
  const crossings = network && buildJunctionPavement(network.roads, network.junctions, levelled);
  const mesh = buildRoadMesh(roads, decks, groundAt, true, streets, levelled, pilot, crossings);
  const walkable = mesh.materialGroups.filter((g) => WALKABLE_ROAD_KINDS.has(g.kind));
  return { mesh, surface: createTriangleSurface(mesh.positions, mesh.indices, walkable) };
}

function analyticHeight(road: Road, x: number, z: number, streets: StreetSurface, levelled: RoadSurface): number {
  const graded = streets.profileHeightAt(road.id, x, z);
  if (graded !== undefined) return graded;
  const profile = levelled.profileOf(road);
  if (!profile) return Number.NaN;
  let best = Infinity, y = Number.NaN;
  for (let i = 1; i < profile.samples.length; i++) {
    const a = profile.samples[i - 1], b = profile.samples[i];
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0;
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) {
      best = d;
      y = profile.heights[i - 1] + (profile.heights[i] - profile.heights[i - 1]) * t;
    }
  }
  return y;
}

/** The car's support rules (collision/body.ts CAR_BODY). */
export const CAR_RULES = { stepUp: 0.22, snapDown: 0.6, maxGrade: 0.5 };

/**
 * Stations along the chain. `offset` moves the probe off the centreline (+ right of travel), as a wheel
 * in a lane. The wheel height follows pickSupport: the highest drawn surface within the car's step and
 * snap reach of the previous station; out of reach, the nearest one is recorded as a step.
 */
export function sampleChain(chain: CorridorChain, step: number, ctx: {
  rawGroundAt: GroundFn; groundAt: GroundFn; streets: StreetSurface; levelled: RoadSurface;
  wheels: { heightsAt(x: number, z: number): number[] };
}, offset = 0): ProfileStation[] {
  const out: ProfileStation[] = [];
  let s = 0;
  let previous: number | undefined;
  chain.roads.forEach((road, k) => {
    const pts = road.nodes.map((n) => n.position);
    if (!chain.forward[k]) pts.reverse();
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.round(len / step));
      const nx = -(b.z - a.z) / (len || 1), nz = (b.x - a.x) / (len || 1);
      for (let j = out.length === 0 && i === 1 ? 0 : 1; j <= n; j++) {
        const t = j / n;
        const x = a.x + (b.x - a.x) * t - nx * offset, z = a.z + (b.z - a.z) * t - nz * offset;
        const profileY = analyticHeight(road, x, z, ctx.streets, ctx.levelled);
        const from = previous ?? profileY;
        const candidates = ctx.wheels.heightsAt(x, z);
        const run = len / n;
        const reach = candidates.filter((y) => y - from <= CAR_RULES.stepUp + CAR_RULES.maxGrade * run && y - from >= -CAR_RULES.snapDown);
        const wheelY = reach.length ? Math.max(...reach)
          : candidates.length ? candidates.reduce((best, y) => (Math.abs(y - from) < Math.abs(best - from) ? y : best))
            : Number.NaN;
        out.push({ s: s + len * t, x, z, roadId: road.id, rawGround: ctx.rawGroundAt(x, z), ground: ctx.groundAt(x, z), profileY, wheelY });
        previous = Number.isFinite(wheelY) ? wheelY : profileY;
      }
      s += len;
    }
  });
  return out;
}

/** The same chain driven the other way. */
export function reverseChain(chain: CorridorChain): CorridorChain {
  return { roads: [...chain.roads].reverse(), forward: [...chain.forward].reverse().map((f) => !f) };
}

export interface ProfileFindings {
  lengthM: number;
  /** Steepest rise per metre over any 10 m window: what a driver feels. */
  maxGrade10m: { grade: number; s: number; roadId: string };
  /** Sharpest change of 10 m grade between consecutive windows (a crest or sag "kink"). */
  maxGradeBreak: { delta: number; s: number; roadId: string };
  /** Largest vertical step between consecutive stations of the drawn pavement. */
  maxWheelStep: { step: number; s: number; roadId: string };
  /** Largest gap between the drawn pavement and the analytic profile along the centreline. */
  maxWheelProfileGap: number;
  /** Closed depressions: a low point with ground rising at least `minDepth` on both sides within `reach`. */
  dips: { s: number; roadId: string; y: number; depth: number }[];
  minClearance: number;
  maxClearance: number;
}

export function analyseProfile(stations: readonly ProfileStation[], minDepth = 1, reach = 60): ProfileFindings {
  const ys = stations.map((p) => (Number.isFinite(p.wheelY) ? p.wheelY : p.profileY));
  const at = (s: number) => {
    let i = 1;
    while (i < stations.length - 1 && stations[i].s < s) i++;
    const a = stations[i - 1], b = stations[i];
    const t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
    return ys[i - 1] + (ys[i] - ys[i - 1]) * t;
  };
  const length = stations[stations.length - 1].s;
  const maxGrade10m = { grade: 0, s: 0, roadId: "" };
  const maxGradeBreak = { delta: 0, s: 0, roadId: "" };
  let lastGrade: number | undefined;
  stations.forEach((p) => {
    if (p.s + 10 > length) return;
    const grade = (at(p.s + 10) - at(p.s)) / 10;
    if (Math.abs(grade) > Math.abs(maxGrade10m.grade)) Object.assign(maxGrade10m, { grade, s: p.s, roadId: p.roadId });
    if (p.s >= 10) {
      const before = (at(p.s) - at(p.s - 10)) / 10;
      const delta = Math.abs(grade - before);
      if (delta > maxGradeBreak.delta) Object.assign(maxGradeBreak, { delta, s: p.s, roadId: p.roadId });
    }
    lastGrade = grade;
  });
  void lastGrade;
  const maxWheelStep = { step: 0, s: 0, roadId: "" };
  let maxWheelProfileGap = 0;
  stations.forEach((p, i) => {
    if (Number.isFinite(p.wheelY) && Number.isFinite(p.profileY)) {
      maxWheelProfileGap = Math.max(maxWheelProfileGap, Math.abs(p.wheelY - p.profileY));
    }
    if (i === 0) return;
    // The part of the rise or drop that a continuous grade does not explain: a kerb-like step.
    const run = p.s - stations[i - 1].s;
    const step = Math.max(0, Math.abs(ys[i] - ys[i - 1]) - 0.3 * run);
    if (step > maxWheelStep.step) Object.assign(maxWheelStep, { step, s: p.s, roadId: p.roadId });
  });
  const dips: ProfileFindings["dips"] = [];
  stations.forEach((p, i) => {
    const y = ys[i];
    const window = stations.map((q, j) => ({ q, y: ys[j] })).filter(({ q }) => Math.abs(q.s - p.s) <= reach);
    if (window.some(({ y: other }) => other < y - 1e-6)) return;
    const left = Math.max(...window.filter(({ q }) => q.s < p.s).map(({ y: v }) => v), -Infinity) - y;
    const right = Math.max(...window.filter(({ q }) => q.s > p.s).map(({ y: v }) => v), -Infinity) - y;
    const depth = Math.min(left, right);
    if (depth >= minDepth && !dips.some((d) => Math.abs(d.s - p.s) < reach)) dips.push({ s: p.s, roadId: p.roadId, y, depth });
  });
  const clearances = stations.map((p, i) => ys[i] - p.ground);
  return {
    lengthM: length, maxGrade10m, maxGradeBreak, maxWheelStep, maxWheelProfileGap, dips,
    minClearance: Math.min(...clearances), maxClearance: Math.max(...clearances),
  };
}

/** Height spread of the drawn pavement of every member road at a junction node, each read on its own profile. */
export function junctionSpread(junction: Junction, roadsById: ReadonlyMap<string, Road>, streets: StreetSurface, levelled: RoadSurface) {
  const heights = junction.members.flatMap(({ roadId, nodeId }) => {
    const road = roadsById.get(roadId);
    const node = road?.nodes.find((n) => n.id === nodeId);
    if (!road || !node || road.bridge) return [];
    const y = analyticHeight(road, node.position.x, node.position.z, streets, levelled);
    return Number.isFinite(y) ? [{ roadId, y }] : [];
  });
  const ys = heights.map((h) => h.y);
  return { heights, spread: ys.length ? Math.max(...ys) - Math.min(...ys) : 0 };
}

function segmentDistance(p: Vec2, a: Vec2, b: Vec2) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}

function crosses(a: Vec2, b: Vec2, c: Vec2, d: Vec2) {
  const o = (p: Vec2, q: Vec2, r: Vec2) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}

function inside(p: Vec2, poly: readonly Vec2[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}

/** Signed clearance from a road's carriageway edge to a footprint: negative when the pavement enters it. */
export function carriagewayClearance(road: Road, building: Building): number {
  const poly = worldFootprint(building);
  const half = road.width / 2;
  let best = Infinity;
  for (let i = 1; i < road.nodes.length; i++) {
    const a = road.nodes[i - 1].position, b = road.nodes[i].position;
    let d = Infinity;
    for (let k = 0; k < poly.length; k++) {
      const c = poly[k], e = poly[(k + 1) % poly.length];
      if (crosses(a, b, c, e)) d = 0;
      d = Math.min(d, segmentDistance(c, a, b), segmentDistance(a, c, e), segmentDistance(b, c, e));
    }
    if (inside(a, poly) || inside(b, poly)) d = 0;
    best = Math.min(best, d - half);
  }
  return best;
}

export function inBounds(p: Vec2, b: WorldBounds) {
  return p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;
}
