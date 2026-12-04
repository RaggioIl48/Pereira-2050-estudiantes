import type { Junction, Road, Vec2 } from "../types";
import type { SurfacePoint } from "./pilotPavement";
import type { LevelProfile, RoadSurface } from "./roadSurface";

// The city centre's corner returns stay inside the nearby mapped footpath.
const PILOTS = [
  { id: "jct_osm_881234221", insetCorners: false },
  { id: "jct_osm_881267263", insetCorners: true },
] as const;

interface Trim {
  start?: number;
  end?: number;
}

interface Arm {
  roadId: string;
  profile: LevelProfile;
  atStart: boolean;
  cut: number;
  angle: number;
  low: SurfacePoint;
  high: SurfacePoint;
}

interface Crossing {
  id: string;
  position: SurfacePoint;
  arms: Arm[];
  corners: SurfacePoint[][];
  triangles: readonly (readonly [SurfacePoint, SurfacePoint, SurfacePoint])[];
}

export interface JunctionPavement {
  junctions: Crossing[];
  trims: ReadonlyMap<string, Trim>;
}

function orientation(a: Vec2, b: Vec2, c: Vec2) {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

export function approachPoint(
  arm: Pick<Arm, "profile" | "atStart">,
  index: number,
  side = 0
): SurfacePoint {
  const { profile, atStart } = arm;
  const { x, z, nx, nz } = profile.samples[index];
  const offset = ((side * profile.road.width) / 2) * (atStart ? 1 : -1);
  return { x: x + offset * nx, z: z + offset * nz, y: profile.heights[index] };
}

function bevelCorner(center: SurfacePoint, a: Arm, b: Arm): SurfacePoint[] {
  const first = approachPoint(a, a.atStart ? 0 : a.profile.samples.length - 1, 1);
  const second = approachPoint(b, b.atStart ? 0 : b.profile.samples.length - 1, -1);
  const ax = a.high.x - first.x,
    az = a.high.z - first.z;
  const bx = b.low.x - second.x,
    bz = b.low.z - second.z;
  const det = ax * bz - az * bx;
  if (Math.abs(det) < 0.01) return [a.high, b.low];
  const dx = second.x - first.x,
    dz = second.z - first.z;
  const t = (dx * bz - dz * bx) / det;
  const s = (dx * az - dz * ax) / det;
  if (t < 0 || s < 0 || t > 0.94 || s > 0.94) return [a.high, b.low];
  const miter = { x: first.x + t * ax, z: first.z + t * az };
  const makeBevel = (edge: SurfacePoint): SurfacePoint => {
    const distance = Math.hypot(edge.x - miter.x, edge.z - miter.z);
    const amount = Math.min(0.8, distance / 2) / distance;
    const p = {
      x: miter.x + (edge.x - miter.x) * amount,
      z: miter.z + (edge.z - miter.z) * amount,
    };
    const area = orientation(center, a.high, b.low);
    const y =
      center.y +
      ((a.high.y - center.y) * orientation(center, p, b.low) +
        (b.low.y - center.y) * orientation(center, a.high, p)) /
        area;
    return { ...p, y };
  };
  const outline = [a.high, makeBevel(a.high), makeBevel(b.low), b.low];
  return outline.slice(1).every((point, i) => orientation(center, outline[i], point) > 0.01)
    ? outline
    : [a.high, b.low];
}

function buildCrossing(
  junction: Junction,
  roads: ReadonlyMap<string, Road>,
  surface: RoadSurface,
  insetCorners: boolean
): Crossing | undefined {
  if (junction.members.length < 3) return;
  const widths = junction.members.map(({ roadId }) => roads.get(roadId)?.width ?? 0);
  const setback = Math.max(7, Math.max(...widths) / 2 + 2);
  const arms: Arm[] = [];
  let position: SurfacePoint | undefined;
  for (const { roadId, nodeId } of junction.members) {
    const road = roads.get(roadId);
    if (
      !road ||
      road.bridge ||
      road.tunnel ||
      road.type === "peatonal" ||
      arms.some((arm) => arm.roadId === roadId)
    )
      return;
    const profile = surface.profileOf(road);
    if (!profile) return; // Grade-separated and separately graded streets keep their existing renderers.
    const atStart = road.nodes[0]?.id === nodeId;
    if (!atStart && road.nodes.at(-1)?.id !== nodeId) return;
    const last = profile.samples.length - 1;
    const end = atStart ? 0 : last;
    const step = atStart ? 1 : -1;
    const from = profile.samples[end];
    const y = profile.heights[end];
    position ??= { x: from.x, z: from.z, y };
    if (
      Math.hypot(position.x - from.x, position.z - from.z) > 0.01 ||
      Math.abs(position.y - y) > 0.01
    )
      return;
    let cut = end + step;
    while (
      cut > 0 &&
      cut < last &&
      Math.abs(profile.stations[cut] - profile.stations[end]) < setback
    )
      cut += step;
    if (cut <= 0 || cut >= last) return;
    const to = profile.samples[cut];
    const angle = Math.atan2(to.z - from.z, to.x - from.x);
    const arm = { roadId, profile, atStart, cut, angle };
    arms.push({ ...arm, low: approachPoint(arm, cut, -1), high: approachPoint(arm, cut, 1) });
  }
  if (!position) return;
  arms.sort((a, b) => a.angle - b.angle);
  const triangles: [SurfacePoint, SurfacePoint, SurfacePoint][] = [];
  const corners: SurfacePoint[][] = [];
  for (let i = 0; i < arms.length; i++) {
    const arm = arms[i],
      next = arms[(i + 1) % arms.length];
    const { low, high, atStart, cut, profile } = arm;
    if (orientation(position, low, high) < 0.01) return;
    const gap = (next.angle - arm.angle + 2 * Math.PI) % (2 * Math.PI);
    const sector = orientation(position, high, next.low);
    if (sector <= 0.01 && gap < Math.PI) return;
    const corner =
      gap >= Math.PI ? [] : insetCorners ? bevelCorner(position, arm, next) : [high, next.low];
    corners.push(corner);
    for (let vertex = 1; vertex < corner.length; vertex++) {
      triangles.push([position, corner[vertex], corner[vertex - 1]]);
    }
    // Capture every longitudinal sample on the axis. All cuts reuse the untouched strips' end rows.
    let previous = position;
    const step = atStart ? 1 : -1;
    for (let row = atStart ? 1 : profile.samples.length - 2; row !== cut + step; row += step) {
      const center = approachPoint(arm, row);
      if (
        orientation(previous, center, low) >= -0.001 ||
        orientation(previous, center, high) <= 0.001
      )
        return;
      triangles.push([previous, center, low], [previous, high, center]);
      previous = center;
    }
  }
  return { id: junction.id, position, arms, corners, triangles };
}

/** Opt-in only. A changed or unsupported junction falls back to its normal strips. */
export function buildJunctionPavement(
  roads: readonly Road[],
  junctions: readonly Junction[],
  surface?: RoadSurface
): JunctionPavement {
  const trims = new Map<string, Trim>();
  const crossings: Crossing[] = [];
  if (!surface) return { junctions: crossings, trims };
  const byId = new Map(roads.map((road) => [road.id, road]));
  for (const { id, insetCorners } of PILOTS) {
    const source = junctions.find((junction) => junction.id === id);
    const crossing = source && buildCrossing(source, byId, surface, insetCorners);
    if (!crossing || crossing.arms.some((arm) => trims.has(arm.roadId))) continue;
    crossings.push(crossing);
    for (const arm of crossing.arms)
      trims.set(arm.roadId, arm.atStart ? { start: arm.cut } : { end: arm.cut });
  }
  return { junctions: crossings, trims };
}
