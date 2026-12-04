import type { Area, Building, Vec2 } from "../types";
import type { GroundFn } from "../terrain";
import { CIRCUNVALAR_CONTINUATION } from "../world/circunvalarContinuation";
import { gradedPairs, type RoadProfile, type StreetSurface } from "./gradeProfile";
import type { SurfacePoint } from "./pilotPavement";
import type { PilotArm, PilotStreetPlan } from "./pilotStreetPlan";
import type { RoadSurface } from "./roadSurface";
import { layoutSidewalks } from "./streetSection";

type Side = -1 | 1;
type Finish = "concrete" | "curb" | "verge";
export interface StreetPatch {
  positions: number[];
  uvs: number[];
}
export interface PilotSidewalks {
  patches: Record<Finish, StreetPatch>;
  heightAt(x: number, z: number): number | undefined;
}

const SIDES = [-1, 1] as const;
const WIDTH_M = 2;
const GUTTER_M = 0.28;
const CURB_M = 0.16;
const RAMP_M = 1.6;
const EXIT_M = 3.5;
const CROSSING_APPROACH_M = 9;
const VERGE_M = 1.35;
const EMPTY_PATCH = (): StreetPatch => ({ positions: [], uvs: [] });

interface End {
  normal?: Vec2;
  width: number;
}

interface Row {
  inner: SurfacePoint;
  gutter: SurfacePoint;
  curbTop: SurfacePoint;
  front: SurfacePoint;
  outer: SurfacePoint;
  toe: SurfacePoint;
}

interface Frame {
  x: number; z: number; y: number; nx: number; nz: number; width: number; available: number;
  exit: number;
}

function interpolate(a: Frame, b: Frame, t: number): Frame {
  return {
    x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t,
    nx: a.nx + (b.nx - a.nx) * t, nz: a.nz + (b.nz - a.nz) * t,
    width: a.width + (b.width - a.width) * t, available: a.available + (b.available - a.available) * t,
    exit: a.exit + (b.exit - a.exit) * t,
  };
}

export function appendStreetPatchQuad(
  patch: StreetPatch, a: SurfacePoint, b: SurfacePoint, c: SurfacePoint, d: SurfacePoint,
  vertical = false, requireFootprint = false,
) {
  const length = Math.hypot(c.x - a.x, c.z - a.z);
  const vertices = [a, b, c, b, d, c];
  const verticalUvs = [0, a.y, 0, b.y, length, c.y, 0, b.y, length, d.y, length, c.y];
  for (let i = 0; i < vertices.length; i += 3) {
    if (requireFootprint) {
      const p = vertices[i], q = vertices[i + 1], r = vertices[i + 2];
      const area = (q.x - p.x) * (r.z - p.z) - (r.x - p.x) * (q.z - p.z);
      if (Math.abs(area) < 1e-7) continue;
    }
    for (let j = i; j < i + 3; j++) {
      const { x, y, z } = vertices[j];
      patch.positions.push(x, y, z);
      if (!vertical) patch.uvs.push(x, -z);
    }
    if (vertical) patch.uvs.push(...verticalUvs.slice(i * 2, i * 2 + 6));
  }
}

function groundStripDistance(point: Vec2, { position, outgoing, road }: PilotArm): number {
  const dx = point.x - position.x, dz = point.z - position.z;
  const along = dx * outgoing.x + dz * outgoing.z;
  const across = Math.abs(dx * outgoing.z - dz * outgoing.x) - road.width / 2;
  return Math.max(-along, along - 16, across);
}

function at(frame: Frame, offset: number, y: number): SurfacePoint {
  return { x: frame.x + frame.nx * offset, y, z: frame.z + frame.nz * offset };
}

/** Obstacle widths come from the existing sidewalk layout. Each top is also the walking surface. */
export function buildPilotSidewalks(
  plan: PilotStreetPlan, streets: StreetSurface, buildings: readonly Building[], areas: readonly Area[],
  groundAt: GroundFn, levelled?: RoadSurface,
): PilotSidewalks {
  const profiles = new Map<string, RoadProfile>();
  const exits = new Map<string, { atStart: boolean; length: number }>();
  const widen = (profile: RoadProfile): RoadProfile => ({
    ...profile, junctionStops: [],
    section: { ...profile.section, sidewalkLeft: WIDTH_M + VERGE_M, sidewalkRight: WIDTH_M + VERGE_M },
  });
  for (const id of plan.roads) {
    const profile = streets.profiles.get(id);
    if (profile) profiles.set(id, widen(profile));
  }
  const { segments } = CIRCUNVALAR_CONTINUATION;
  const sourcedCrossings = segments.flatMap(({ roadId, crossings }) =>
    [...crossings].map((crossing) => ({ ...crossing, avenueId: roadId })));
  const exitArms = (arms: PilotArm[]) => {
    for (const { roadId, nextRoadId } of segments) {
      const pair = arms.filter(({ road }) => road.id === roadId || road.id === nextRoadId);
      if (pair.length === 2 && pair[0].road.id !== pair[1].road.id) return pair;
    }
    return [];
  };
  const addApproach = (exit: PilotArm, length: number) => {
    const base = levelled?.profileOf(exit.road);
    if (!base) return;
    exits.set(exit.road.id, { atStart: exit.atStart, length });
    const half = exit.road.width / 2;
    profiles.set(exit.road.id, widen({
      ...base, roadId: exit.road.id, range: [0, base.stations[base.stations.length - 1]], points: [],
      junctionStops: [], section: { left: half, right: half, sidewalkLeft: 0, sidewalkRight: 0,
        kerb: 0.15, evidence: "estimated", recorded: false },
    }));
  };
  for (const junction of plan.junctions) {
    for (const { roadId, avenueId } of sourcedCrossings) {
      if (roadId === avenueId || !plan.roads.has(avenueId) ||
        !junction.arms.some(({ road }) => road.id === avenueId)) continue;
      const approach = junction.arms.find(({ road, position }) => road.id === roadId &&
        (road.nodes[0].position === position || road.nodes.at(-1)?.position === position));
      if (approach) addApproach(approach, CROSSING_APPROACH_M);
    }
    const arms = junction.arms.length === 2 ? junction.arms : exitArms(junction.arms);
    if (arms.length !== 2) continue;
    const exit = arms.find(({ road }) => !plan.roads.has(road.id));
    if (exit && exit.road.width === arms.find((arm) => arm !== exit)!.road.width) addApproach(exit, EXIT_M);
  }
  const widths = new Map(layoutSidewalks({ ...streets, profiles }, buildings, areas).roads.map((road) => [road.roadId, road]));
  const ends = new Map<string, End>();
  const bevels: { a: PilotArm; b: PilotArm; side: Side; otherSide: Side }[] = [];
  const key = (id: string, atStart: boolean, side: Side) => `${id}:${atStart}:${side}`;
  const index = (p: RoadProfile, start: boolean) => start ? 0 : p.samples.length - 1;
  for (const junction of plan.junctions) {
    const arms = junction.arms.length === 2 ? junction.arms : exitArms(junction.arms);
    if (arms.length !== 2) continue;
    const [a, b] = arms;
    if (a.road.id === b.road.id || a.road.width !== b.road.width) continue;
    const wa = widths.get(a.road.id), wb = widths.get(b.road.id);
    if (!wa || !wb) continue;
    const ia = index(wa.profile, a.atStart), ib = index(wb.profile, b.atStart);
    const na = wa.profile.samples[ia], nb = wb.profile.samples[ib];
    const sign = a.atStart === b.atStart ? -1 : 1;
    const mx = na.nx + nb.nx * sign, mz = na.nz + nb.nz * sign;
    const scale = mx * na.nx + mz * na.nz;
    if (scale < 0.5) continue;
    for (const side of SIDES) {
      const otherSide = (side * sign) as Side;
      const width = Math.min((side < 0 ? wa.left : wa.right)[ia], (otherSide < 0 ? wb.left : wb.right)[ib]);
      const outer = (mx * a.outgoing.x + mz * a.outgoing.z) * side < -1e-5 &&
        (mx * b.outgoing.x + mz * b.outgoing.z) * side < -1e-5;
      const normal = outer ? undefined : { x: mx / scale, z: mz / scale };
      ends.set(key(a.road.id, a.atStart, side), { normal, width });
      ends.set(key(b.road.id, b.atStart, otherSide), { normal: normal && { x: normal.x * sign, z: normal.z * sign }, width });
      if (outer) bevels.push({ a, b, side, otherSide });
    }
  }

  const patches = { concrete: EMPTY_PATCH(), curb: EMPTY_PATCH(), verge: EMPTY_PATCH() };
  const endRows = new Map<string, Row>();
  function connect(a: Row, b: Row) {
    appendStreetPatchQuad(patches.curb, a.inner, a.gutter, b.inner, b.gutter);
    appendStreetPatchQuad(patches.curb, a.gutter, a.curbTop, b.gutter, b.curbTop, true);
    appendStreetPatchQuad(patches.curb, a.curbTop, a.front, b.curbTop, b.front);
    appendStreetPatchQuad(patches.concrete, a.front, a.outer, b.front, b.outer, false, true);
    appendStreetPatchQuad(patches.verge, a.outer, a.toe, b.outer, b.toe);
  }

  for (const { profile, left, right } of widths.values()) {
    const { roadId, samples, heights, stations, section } = profile;
    const exit = exits.get(roadId);
    const exitLength = exit?.length ?? EXIT_M;
    const crossingNode = sourcedCrossings.find((crossing) => crossing.roadId === roadId);
    const road = crossingNode && plan.junctions.flatMap(({ arms }) => arms).find((arm) => arm.road.id === roadId)?.road;
    const crossing = road?.nodes.find(({ id }) => id === crossingNode?.nodeId)?.position;
    const branches = plan.junctions
      .filter(({ arms }) => arms.length > 2 && arms.some(({ road }) => road.id === roadId))
      .flatMap(({ arms }) => {
        const through = exitArms(arms);
        return arms.filter(({ road }) => {
          if (crossingNode && crossingNode.roadId !== crossingNode.avenueId) return road.id === crossingNode.avenueId;
          return road.id !== roadId && !plan.roads.has(road.id) &&
            !(through.some((arm) => arm.road.id === roadId) && through.some((arm) => arm.road.id === road.id));
        });
      });
    for (const side of SIDES) {
      const edge = side < 0 ? -section.left : section.right;
      const widthAt = side < 0 ? left : right;
      const frame = (i: number): Frame => {
        const sample = samples[i];
        const end = i === 0 || i === samples.length - 1 ? ends.get(key(roadId, i === 0, side)) : undefined;
        const available = end?.width ?? widthAt[i];
        const fromExit = exit === undefined ? 0 : exit.atStart ? stations[i] : stations[stations.length - 1] - stations[i];
        return {
          ...sample, y: heights[i], nx: end?.normal?.x ?? sample.nx, nz: end?.normal?.z ?? sample.nz,
          width: Math.min(WIDTH_M, available), available, exit: fromExit,
        };
      };
      const clearance = (point: Frame) => {
        const inner = at(point, edge, point.y);
        const outer = at(point, edge + side * point.width, point.y);
        return Math.min(Infinity, ...branches.map((branch) =>
          Math.min(groundStripDistance(inner, branch), groundStripDistance(outer, branch))));
      };
      const row = (point: Frame): Row => {
        const fade = Math.max(0, Math.min(1, (exitLength - point.exit) / EXIT_M));
        // Match the street kit\u0027s 3 m zebra at the mapped crossing node.
        const crossingClearance = crossing ? Math.hypot(point.x - crossing.x, point.z - crossing.z) - 1.5 : Infinity;
        const curbLift = section.kerb * Math.max(0, Math.min(1, clearance(point) / RAMP_M, crossingClearance / RAMP_M)) * fade;
        const width = point.width * fade;
        const gutter = Math.min(GUTTER_M, width * 0.25);
        const front = Math.min(gutter + CURB_M, width * 0.5);
        const lip = point.y + curbLift;
        const outside = edge + side * width;
        const verge = Math.max(0, Math.min(VERGE_M, point.available - width));
        const toe = at(point, outside + side * verge, 0);
        toe.y = groundAt(toe.x, toe.z) - 0.035;
        return { inner: at(point, edge, point.y), gutter: at(point, edge + side * gutter, point.y),
          curbTop: at(point, edge + side * gutter, lip), front: at(point, edge + side * front, lip),
          outer: at(point, outside, lip), toe };
      };
      for (const i of gradedPairs(profile)) {
        const a = frame(i - 1), b = frame(i);
        if (Math.min(a.exit, b.exit) > exitLength || Math.max(a.width, b.width) < 0.05) continue;
        const steps = Math.max(1, Math.ceil(stations[i] - stations[i - 1]));
        for (let j = 0; j < steps; j++) {
          let from = interpolate(a, b, j / steps), to = interpolate(a, b, (j + 1) / steps);
          const start = clearance(from), end = clearance(to);
          if (start <= 0 && end <= 0) continue;
          if (start <= 0 || end <= 0) {
            const t = start / (start - end);
            const cut = interpolate(from, to, t);
            if (start <= 0) from = cut;
            else to = cut;
          }
          if (from.exit > exitLength) from = interpolate(from, to, (from.exit - exitLength) / (from.exit - to.exit));
          if (to.exit > exitLength) to = interpolate(from, to, (exitLength - from.exit) / (to.exit - from.exit));
          connect(row(from), row(to));
        }
      }
      for (const atStart of [true, false]) {
        if (ends.has(key(roadId, atStart, side))) endRows.set(key(roadId, atStart, side), row(frame(index(profile, atStart))));
      }
    }
  }
  for (const { a, b, side, otherSide } of bevels) {
    const from = endRows.get(key(a.road.id, a.atStart, side)), to = endRows.get(key(b.road.id, b.atStart, otherSide));
    if (from && to) connect(from, to);
  }
  return { patches, heightAt: sidewalkHeight(patches.concrete.positions) };
}

export function sidewalkHeight(triangles: readonly number[]): PilotSidewalks["heightAt"] {
  return (x, z) => {
    let height: number | undefined;
    for (let i = 0; i < triangles.length; i += 9) {
      const ax = triangles[i], az = triangles[i + 2];
      const bx = triangles[i + 3], bz = triangles[i + 5];
      const cx = triangles[i + 6], cz = triangles[i + 8];
      if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || z < Math.min(az, bz, cz) || z > Math.max(az, bz, cz)) continue;
      const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(det) < 1e-7) continue;
      const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / det;
      const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / det;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const ay = triangles[i + 1];
      const y = ay + u * (triangles[i + 4] - ay) + v * (triangles[i + 7] - ay);
      height = Math.max(height ?? y, y);
    }
    return height;
  };
}
