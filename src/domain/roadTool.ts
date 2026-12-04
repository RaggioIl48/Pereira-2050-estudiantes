import { JunctionMember, Road, RoadType, UrbanProject, Vec2 } from "./types";
import { GroundFn } from "./terrain";
import { ROAD_DEFAULT_WIDTH } from "./constants";
import { addRoad, connectNodes, insertRoadNode } from "./commands/roads";

// Game-like road drawing (docs/roadmap/G1-edicion-tipo-juego.md, principles P3 to P5): points snap to
// the network, ending on a road joins it, and crossing water or a deep dip makes the road a bridge.

export const SNAP_RADIUS_M = 8;
const MIN_POINT_DISTANCE_M = 1;
const REUSE_NODE_DISTANCE_M = 0.5;
const BRIDGE_DIP_M = 6;
const BRIDGE_SAMPLE_M = 5;

export type SnapTarget =
  | { kind: "free"; position: Vec2 }
  | { kind: "node"; position: Vec2; roadId: string; nodeId: string }
  | { kind: "segment"; position: Vec2; roadId: string; segmentIndex: number };

function project2(p: Vec2, a: Vec2, b: Vec2): { point: Vec2; distance: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSq));
  const point = { x: a.x + dx * t, z: a.z + dz * t };
  return { point, distance: Math.hypot(p.x - point.x, p.z - point.z) };
}

/** Nodes win over segments: ending near an existing end or crossing joins there, not a metre beside it. */
export function snapToNetwork(project: UrbanProject, point: Vec2, radius = SNAP_RADIUS_M): SnapTarget {
  let bestNode: SnapTarget | null = null;
  let bestNodeDistance = radius;
  let bestSegment: SnapTarget | null = null;
  let bestSegmentDistance = radius;
  for (const road of project.roads) {
    road.nodes.forEach((n, i) => {
      const d = Math.hypot(n.position.x - point.x, n.position.z - point.z);
      if (d <= bestNodeDistance) {
        bestNodeDistance = d;
        bestNode = { kind: "node", position: n.position, roadId: road.id, nodeId: n.id };
      }
      if (i === 0) return;
      const hit = project2(point, road.nodes[i - 1].position, n.position);
      if (hit.distance <= bestSegmentDistance) {
        bestSegmentDistance = hit.distance;
        bestSegment = { kind: "segment", position: hit.point, roadId: road.id, segmentIndex: i - 1 };
      }
    });
  }
  return bestNode ?? bestSegment ?? { kind: "free", position: point };
}

/** The road under a point, within its own half width plus a margin. Used to select and demolish roads. */
export function nearestRoad(project: UrbanProject, point: Vec2, margin = 2): { roadId: string; distance: number } | null {
  let best: { roadId: string; distance: number } | null = null;
  for (const road of project.roads) {
    for (let i = 1; i < road.nodes.length; i++) {
      const { distance } = project2(point, road.nodes[i - 1].position, road.nodes[i].position);
      if (distance <= road.width / 2 + margin && (!best || distance < best.distance)) best = { roadId: road.id, distance };
    }
  }
  return best;
}

function segmentsCross(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const side = (p: Vec2, q: Vec2, r: Vec2) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const d1 = side(c, d, a);
  const d2 = side(c, d, b);
  const d3 = side(a, b, c);
  const d4 = side(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Crossing water or a dip deeper than BRIDGE_DIP_M below the straight line means a bridge. */
export function needsBridge(project: UrbanProject, a: Vec2, b: Vec2, groundAt: GroundFn): boolean {
  for (const w of project.waterways ?? []) {
    for (let i = 1; i < w.points.length; i++) if (segmentsCross(a, b, w.points[i - 1], w.points[i])) return true;
  }
  for (const area of project.areas) {
    if (area.type !== "agua") continue;
    const ring = area.polygon;
    for (let i = 0; i < ring.length; i++) if (segmentsCross(a, b, ring[i], ring[(i + 1) % ring.length])) return true;
  }
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(length / BRIDGE_SAMPLE_M));
  const ga = groundAt(a.x, a.z);
  const gb = groundAt(b.x, b.z);
  for (let k = 1; k < steps; k++) {
    const t = k / steps;
    const line = ga + (gb - ga) * t;
    if (line - groundAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) > BRIDGE_DIP_M) return true;
  }
  return false;
}

function distinctPoints(points: readonly SnapTarget[]): SnapTarget[] {
  const out: SnapTarget[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.position.x - last.position.x, p.position.z - last.position.z) >= MIN_POINT_DISTANCE_M) out.push(p);
  }
  return out;
}

export function polylineLength(points: readonly Vec2[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return total;
}

/** What the drawing tool shows while the mouse moves: no change to the project. */
export function previewRoad(project: UrbanProject, points: readonly SnapTarget[], groundAt: GroundFn) {
  const clean = distinctPoints(points).map((p) => p.position);
  let bridge = false;
  for (let i = 1; i < clean.length && !bridge; i++) bridge = needsBridge(project, clean[i - 1], clean[i], groundAt);
  return { positions: clean, length: polylineLength(clean), bridge };
}

export interface PlanOptions {
  type: RoadType;
  width?: number;
  groundAt: GroundFn;
  newId: (prefix: "road" | "node" | "jct") => string;
}

/** Finds the node of `roadId` at `position`, inserting one on the nearest segment if there is none. */
function attachToRoad(
  project: UrbanProject,
  roadId: string,
  position: Vec2,
  newId: PlanOptions["newId"]
): { project: UrbanProject; member: JunctionMember | null } {
  const road = project.roads.find((r) => r.id === roadId);
  if (!road) return { project, member: null };
  const existing = road.nodes.find((n) => Math.hypot(n.position.x - position.x, n.position.z - position.z) < REUSE_NODE_DISTANCE_M);
  if (existing) return { project, member: { roadId, nodeId: existing.id } };
  let bestIndex = 0;
  let bestDistance = Infinity;
  for (let i = 1; i < road.nodes.length; i++) {
    const { distance } = project2(position, road.nodes[i - 1].position, road.nodes[i].position);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i - 1;
    }
  }
  const nodeId = newId("node");
  const next = insertRoadNode(project, roadId, bestIndex, { id: nodeId, position });
  return { project: next, member: next === project ? null : { roadId, nodeId } };
}

/**
 * Turns the clicked points into one new road, as a single change of the project (one undo step).
 * Points on existing roads split them if needed and join the new road to them with junctions.
 */
export function planRoad(
  project: UrbanProject,
  points: readonly SnapTarget[],
  options: PlanOptions
): { project: UrbanProject; roadId: string; bridge: boolean; length: number } | null {
  const clean = distinctPoints(points);
  if (clean.length < 2) return null;

  let work = project;
  const attachments: (JunctionMember | null)[] = [];
  for (const p of clean) {
    if (p.kind === "node") attachments.push({ roadId: p.roadId, nodeId: p.nodeId });
    else if (p.kind === "segment") {
      const result = attachToRoad(work, p.roadId, p.position, options.newId);
      work = result.project;
      attachments.push(result.member);
    } else attachments.push(null);
  }

  const { positions, length, bridge } = previewRoad(project, clean, options.groundAt);
  const roadId = options.newId("road");
  const nodeIds = positions.map(() => options.newId("node"));
  const road: Road = {
    id: roadId,
    type: options.type,
    width: options.width ?? ROAD_DEFAULT_WIDTH[options.type],
    nodes: positions.map((position, i) => ({ id: nodeIds[i], position })),
    ...(bridge ? { bridge: true } : {}),
  };
  const added = addRoad(work, road);
  if (added === work) return null;
  work = added;

  attachments.forEach((member, i) => {
    if (member) work = connectNodes(work, member, { roadId, nodeId: nodeIds[i] }, options.newId("jct"));
  });
  return { project: work, roadId, bridge, length };
}
