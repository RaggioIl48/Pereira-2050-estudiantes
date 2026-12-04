import type { RoadType, UrbanProject, Vec2, WorldBounds } from "../types";

// Road graph (contract F3-T6, docs/roadmap/F3-base-para-simular.md). Undirected: each edge is listed
// at both ends. A vertex is a junction (by its id) or a road node outside junctions (by the node id).

export type VertexId = string;
export interface GraphEdge { id: string; from: VertexId; to: VertexId; roadId: string; roadType: RoadType; length: number; width: number }
export interface RoadGraph { vertices: Map<VertexId, Vec2>; edges: GraphEdge[]; adjacency: Map<VertexId, GraphEdge[]> }
export interface AccessPoint { edgeId: string; t: number; position: Vec2; distance: number }

const MIN_SEGMENT_M = 0.01;
const PORTAL_M = 5;

export function buildRoadGraph(project: UrbanProject): RoadGraph {
  const roadById = new Map(project.roads.map((road) => [road.id, road]));
  const nodeIndex = new Map<string, number>();
  for (const road of project.roads) {
    road.nodes.forEach((node, index) => nodeIndex.set(node.id, index));
  }
  const junctionOf = new Map<string, string>();
  for (const junction of project.junctions ?? []) {
    const memberInfo = junction.members.map((member) => {
      const road = roadById.get(member.roadId);
      const idx = nodeIndex.get(member.nodeId) ?? -1;
      const bridge = Boolean(road?.bridge);
      const layer = road?.layer ?? 0;
      return { member, road, idx, bridge, layer };
    });
    const levels = new Set(memberInfo.map((info) => `${info.bridge ? 1 : 0}:${info.layer}`));
    // A layer tag alone does not give an ordinary road a separate deck.
    const splitsElevatedCrossing =
      levels.size > 1 &&
      memberInfo.some(
        (info) =>
          info.road !== undefined &&
          info.bridge &&
          info.idx > 0 &&
          info.idx < info.road.nodes.length - 1
      );
    for (const info of memberInfo) {
      junctionOf.set(
        info.member.nodeId,
        splitsElevatedCrossing ? `${junction.id}@${info.bridge ? 1 : 0}:${info.layer}` : junction.id
      );
    }
  }
  const vertices = new Map<VertexId, Vec2>();
  const edges: GraphEdge[] = [];
  const adjacency = new Map<VertexId, GraphEdge[]>();
  const vertexFor = (nodeId: string, position: Vec2): VertexId => {
    const id = junctionOf.get(nodeId) ?? nodeId;
    if (!vertices.has(id)) {
      vertices.set(id, { x: position.x, z: position.z });
      adjacency.set(id, []);
    }
    return id;
  };
  for (const road of project.roads) {
    if (road.nodes.length === 0) continue;
    let from = vertexFor(road.nodes[0].id, road.nodes[0].position);
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i];
      const length = Math.hypot(b.position.x - a.x, b.position.z - a.z);
      // A segment under 1 cm makes no edge: its two ends are the same vertex.
      if (length < MIN_SEGMENT_M) {
        if (junctionOf.has(b.id) && !vertices.has(junctionOf.get(b.id)!)) {
          vertices.set(junctionOf.get(b.id)!, vertices.get(from)!);
          adjacency.set(junctionOf.get(b.id)!, adjacency.get(from)!);
        }
        continue;
      }
      const to = vertexFor(b.id, b.position);
      const edge: GraphEdge = { id: `${road.id}:${i - 1}`, from, to, roadId: road.id, roadType: road.type, length, width: road.width };
      edges.push(edge);
      adjacency.get(from)!.push(edge);
      if (to !== from) adjacency.get(to)!.push(edge);
      from = to;
    }
  }
  return { vertices, edges, adjacency };
}

export function connectedComponents(graph: RoadGraph): VertexId[][] {
  const seen = new Set<VertexId>();
  const components: VertexId[][] = [];
  for (const start of [...graph.vertices.keys()].sort()) {
    if (seen.has(start)) continue;
    const component: VertexId[] = [];
    const stack = [start];
    seen.add(start);
    while (stack.length > 0) {
      const v = stack.pop()!;
      component.push(v);
      for (const e of graph.adjacency.get(v) ?? []) {
        const other = e.from === v ? e.to : e.from;
        if (!seen.has(other)) {
          seen.add(other);
          stack.push(other);
        }
      }
    }
    components.push(component.sort());
  }
  return components;
}

/** Closest point of the network to `point`; ties go to the smaller edge id. */
export function nearestAccess(graph: RoadGraph, point: Vec2): AccessPoint | null {
  let best: AccessPoint | null = null;
  for (const edge of graph.edges) {
    const a = graph.vertices.get(edge.from)!, b = graph.vertices.get(edge.to)!;
    const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSq));
    const position = { x: a.x + dx * t, z: a.z + dz * t };
    const distance = Math.hypot(point.x - position.x, point.z - position.z);
    if (!best || distance < best.distance - 1e-9 || (Math.abs(distance - best.distance) <= 1e-9 && edge.id < best.edgeId)) {
      best = { edgeId: edge.id, t, position, distance };
    }
  }
  return best;
}

/** Within 5 m of the world limit. The contract's world limit is passed explicitly as `bounds`. */
export function isPortal(position: Vec2, bounds: WorldBounds): boolean {
  return position.x - bounds.minX <= PORTAL_M || bounds.maxX - position.x <= PORTAL_M
    || position.z - bounds.minZ <= PORTAL_M || bounds.maxZ - position.z <= PORTAL_M;
}
