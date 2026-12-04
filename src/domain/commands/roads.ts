import { Junction, JunctionMember, Road, RoadNode, RoadType, UrbanProject, Vec2 } from "../types";
import { ROAD_LIMITS, ROAD_TYPES } from "../constants";
import { getWorldBounds } from "../bounds";
import { clamp } from "../math";

const MIN_NODE_DISTANCE_M = 0.01;

function clampToWorld(project: UrbanProject, position: Vec2): Vec2 {
  const bounds = getWorldBounds(project);
  return { x: clamp(position.x, bounds.minX, bounds.maxX), z: clamp(position.z, bounds.minZ, bounds.maxZ) };
}

const finite = (p: Vec2) => Number.isFinite(p.x) && Number.isFinite(p.z);
const validWidth = (w: number) => Number.isFinite(w) && w >= ROAD_LIMITS.minWidth && w <= ROAD_LIMITS.maxWidth;
const sameMember = (a: JunctionMember, b: JunctionMember) => a.roadId === b.roadId && a.nodeId === b.nodeId;

function usedIds(project: UrbanProject): Set<string> {
  const ids = new Set<string>();
  for (const r of project.roads) {
    ids.add(r.id);
    for (const n of r.nodes) ids.add(n.id);
  }
  return ids;
}

/** Drops members of removed roads or nodes, and junctions left with fewer than 2 members. */
function cleanJunctions(project: UrbanProject, roads: Road[]): Junction[] | undefined {
  if (!project.junctions) return project.junctions;
  const alive = new Set(roads.flatMap((r) => r.nodes.map((n) => `${r.id}/${n.id}`)));
  return project.junctions
    .map((j) => ({ ...j, members: j.members.filter((m) => alive.has(`${m.roadId}/${m.nodeId}`)) }))
    .filter((j) => j.members.length >= 2);
}

function withRoads(project: UrbanProject, roads: Road[]): UrbanProject {
  return { ...project, roads, junctions: cleanJunctions(project, roads) };
}

function junctionOf(project: UrbanProject, member: JunctionMember): Junction | undefined {
  return project.junctions?.find((j) => j.members.some((m) => sameMember(m, member)));
}

export function addRoad(project: UrbanProject, road: Road): UrbanProject {
  if (road.nodes.length < 2 || !validWidth(road.width) || !road.nodes.every((n) => finite(n.position))) return project;
  for (let i = 1; i < road.nodes.length; i++) {
    const a = road.nodes[i - 1].position;
    const b = road.nodes[i].position;
    if (Math.hypot(a.x - b.x, a.z - b.z) < MIN_NODE_DISTANCE_M) return project;
  }
  const ids = usedIds(project);
  const own = new Set<string>();
  for (const id of [road.id, ...road.nodes.map((n) => n.id)]) {
    if (ids.has(id) || own.has(id)) return project;
    own.add(id);
  }
  const clean: Road = { ...road, nodes: road.nodes.map((n) => ({ ...n, position: clampToWorld(project, n.position) })) };
  return { ...project, roads: [...project.roads, clean] };
}

export function deleteRoad(project: UrbanProject, roadId: string): UrbanProject {
  if (!project.roads.some((r) => r.id === roadId)) return project;
  return withRoads(project, project.roads.filter((r) => r.id !== roadId));
}

/** Pavement on each side of a street that a green corridor keeps, so the park covers the whole street space. */
const CORRIDOR_MARGIN_M = 2;
/** At a sharp bend the offset corner would shoot far out; it never goes farther than twice the half width. */
const MAX_MITER_FACTOR = 2;

/** Outline of the street space (carriageway plus pavements) along an ordered list of points. */
export function corridorPolygon(points: readonly Vec2[], width: number): Vec2[] {
  const path = points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) > MIN_NODE_DISTANCE_M);
  if (path.length < 2) return [];
  const half = width / 2 + CORRIDOR_MARGIN_M;
  // Unit normal on the left of each segment.
  const normals = path.slice(1).map((p, i) => {
    const dx = p.x - path[i].x;
    const dz = p.z - path[i].z;
    const length = Math.hypot(dx, dz);
    return { x: -dz / length, z: dx / length };
  });
  const left: Vec2[] = [];
  const right: Vec2[] = [];
  path.forEach((p, i) => {
    const before = normals[Math.max(i - 1, 0)];
    const after = normals[Math.min(i, normals.length - 1)];
    const sx = before.x + after.x;
    const sz = before.z + after.z;
    const length = Math.hypot(sx, sz);
    const n = length < 1e-9 ? before : { x: sx / length, z: sz / length };
    const reach = half / Math.max(n.x * before.x + n.z * before.z, 1 / MAX_MITER_FACTOR);
    left.push({ x: p.x + n.x * reach, z: p.z + n.z * reach });
    right.push({ x: p.x - n.x * reach, z: p.z - n.z * reach });
  });
  return [...left, ...right.reverse()];
}

/**
 * Takes a street out of the city and puts a park where its space was, in one undoable step: the road leaves
 * the network the traffic is built from and the area is drawn and planted like any park. Bridges and tunnels
 * (the viaduct) are not ground, so they stay.
 */
export function convertRoadToGreenCorridor(project: UrbanProject, roadId: string, newAreaId: string): UrbanProject {
  const road = project.roads.find((r) => r.id === roadId);
  if (!road || road.bridge || road.tunnel || !newAreaId || project.areas.some((a) => a.id === newAreaId)) return project;
  const polygon = corridorPolygon(road.nodes.map((n) => n.position), road.width);
  if (polygon.length < 3 || !polygon.every(finite)) return project;
  const withoutRoad = withRoads(project, project.roads.filter((r) => r.id !== roadId));
  const label = road.label ? `Corredor verde (${road.label})` : "Corredor verde";
  return { ...withoutRoad, areas: [...project.areas, { id: newAreaId, type: "parque", label, polygon }] };
}

export function updateRoad(
  project: UrbanProject,
  roadId: string,
  patch: { type?: RoadType; width?: number; label?: string; bridge?: boolean }
): UrbanProject {
  const index = project.roads.findIndex((r) => r.id === roadId);
  if (index < 0) return project;
  if (patch.width !== undefined && !validWidth(patch.width)) return project;
  if (patch.type !== undefined && !ROAD_TYPES.includes(patch.type)) return project;
  const updated: Road = { ...project.roads[index], ...patch };
  if (updated.label === "") delete updated.label;
  const roads = [...project.roads];
  roads[index] = updated;
  return { ...project, roads };
}

/** Moves a node and every node joined to it in a junction, so connected roads stay connected. */
export function moveRoadNode(project: UrbanProject, roadId: string, nodeId: string, position: Vec2): UrbanProject {
  if (!finite(position)) return project;
  const road = project.roads.find((r) => r.id === roadId);
  if (!road || !road.nodes.some((n) => n.id === nodeId)) return project;
  const target = clampToWorld(project, position);
  const group = junctionOf(project, { roadId, nodeId })?.members ?? [{ roadId, nodeId }];
  const moving = new Set(group.map((m) => `${m.roadId}/${m.nodeId}`));
  const roads = project.roads.map((r) =>
    r.nodes.some((n) => moving.has(`${r.id}/${n.id}`))
      ? { ...r, nodes: r.nodes.map((n) => (moving.has(`${r.id}/${n.id}`) ? { ...n, position: target } : n)) }
      : r
  );
  return { ...project, roads };
}

export function insertRoadNode(project: UrbanProject, roadId: string, afterIndex: number, node: RoadNode): UrbanProject {
  const index = project.roads.findIndex((r) => r.id === roadId);
  if (index < 0 || !finite(node.position) || usedIds(project).has(node.id)) return project;
  const road = project.roads[index];
  if (!Number.isInteger(afterIndex) || afterIndex < 0 || afterIndex >= road.nodes.length - 1) return project;
  const nodes = [...road.nodes];
  nodes.splice(afterIndex + 1, 0, { ...node, position: clampToWorld(project, node.position) });
  const roads = [...project.roads];
  roads[index] = { ...road, nodes };
  return { ...project, roads };
}

export function removeRoadNode(project: UrbanProject, roadId: string, nodeId: string): UrbanProject {
  const index = project.roads.findIndex((r) => r.id === roadId);
  if (index < 0) return project;
  const road = project.roads[index];
  if (road.nodes.length <= 2 || !road.nodes.some((n) => n.id === nodeId)) return project;
  const roads = [...project.roads];
  roads[index] = { ...road, nodes: road.nodes.filter((n) => n.id !== nodeId) };
  return withRoads(project, roads);
}

/**
 * Joins two nodes of different roads without merging their identities: `b` moves onto `a`, and both end
 * up in the same junction (an existing one is reused or merged).
 */
export function connectNodes(
  project: UrbanProject,
  a: JunctionMember,
  b: JunctionMember,
  newJunctionId: string
): UrbanProject {
  if (a.roadId === b.roadId) return project;
  const roadA = project.roads.find((r) => r.id === a.roadId);
  const nodeA = roadA?.nodes.find((n) => n.id === a.nodeId);
  const roadB = project.roads.find((r) => r.id === b.roadId);
  if (!nodeA || !roadB?.nodes.some((n) => n.id === b.nodeId)) return project;

  const ja = junctionOf(project, a);
  const jb = junctionOf(project, b);
  if (ja && ja === jb) return project;
  const members = [...(ja?.members ?? [a]), ...(jb?.members ?? [b])];
  if (new Set(members.map((m) => m.roadId)).size !== members.length) return project;

  const moved = moveRoadNode(project, b.roadId, b.nodeId, nodeA.position);
  const kept = ja ?? jb;
  const others = (moved.junctions ?? []).filter((j) => j !== ja && j !== jb);
  const junction: Junction = { id: kept?.id ?? newJunctionId, members };
  return { ...moved, junctions: [...others, junction] };
}
