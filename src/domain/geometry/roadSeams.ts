import type { Junction, Road, Vec2 } from "../types";

export interface RoadSeam {
  roadId: string;
  y: number;
  corners: readonly [Vec2, Vec2, Vec2];
}

function cross(a: Vec2, b: Vec2, p: Vec2): number {
  return (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
}

/** Close the outside wedge between end rows of a through street as it bends at a junction. */
export function roadSeams(
  junction: Junction,
  roads: ReadonlyMap<string, Road>,
  anchors: ReadonlyMap<string, number>,
  widthTransitionRoads: ReadonlySet<string>,
): RoadSeam[] {
  const ends = junction.members.flatMap(({ roadId, nodeId }) => {
    const road = roads.get(roadId);
    if (!road || road.bridge || road.tunnel || road.nodes.length < 2) return [];
    const nodes = road.nodes;
    const i = nodes[0].id === nodeId ? 0 : nodes.at(-1)!.id === nodeId ? nodes.length - 1 : -1;
    if (i < 0) return [];
    const { x, z } = nodes[i].position;
    const next = nodes[i === 0 ? 1 : i - 1].position;
    const length = Math.hypot(next.x - x, next.z - z);
    return length < 0.01 ? [] : [{ road, x, z, dx: (next.x - x) / length, dz: (next.z - z) / length }];
  });
  const used = new Set<string>();
  const seams: RoadSeam[] = [];
  for (const a of ends) {
    const y = anchors.get(a.road.id);
    if (y === undefined) continue;
    // Match the same width first. A change in width closes the wedge only between designated
    // carriageways that both have a graded anchor at this junction.
    const opposing = ends.filter((end) => end.x === a.x && end.z === a.z && end.road !== a.road)
      .map((end) => ({ ...end, dot: a.dx * end.dx + a.dz * end.dz }))
      .filter((end) => end.dot < -Math.SQRT1_2).sort((left, right) => left.dot - right.dot);
    const transition = widthTransitionRoads.has(a.road.id);
    const b = opposing.find((end) => end.road.width === a.road.width)
      ?? (transition ? opposing.find((end) => widthTransitionRoads.has(end.road.id) && anchors.has(end.road.id)) : undefined);
    if (!b) continue;
    const pair = [a.road.id, b.road.id].sort().join("\0");
    if (used.has(pair)) continue;
    used.add(pair);
    const center = { x: a.x, z: a.z };
    const halfA = a.road.width / 2, halfB = b.road.width / 2;
    for (const side of [-1, 1]) {
      const p = { x: a.x - a.dz * side * halfA, z: a.z + a.dx * side * halfA };
      const q = { x: b.x + b.dz * side * halfB, z: b.z - b.dx * side * halfB };
      const mx = p.x + q.x - 2 * center.x, mz = p.z + q.z - 2 * center.z;
      if (mx * a.dx + mz * a.dz >= -1e-6 || mx * b.dx + mz * b.dz >= -1e-6) continue;
      const corners = cross(center, p, q) < 0 ? [center, p, q] as const : [center, q, p] as const;
      seams.push({ roadId: a.road.id, y, corners });
    }
  }
  return seams;
}

export function seamContains({ corners: [a, b, c] }: RoadSeam, point: Vec2): boolean {
  return cross(a, b, point) <= 1e-6 && cross(b, c, point) <= 1e-6 && cross(c, a, point) <= 1e-6;
}
