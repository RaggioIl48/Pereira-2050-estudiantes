import { createHash } from "node:crypto";
import type { Area, Road, Vec2 } from "../../src/domain/types";

/** Walk each directed half-edge once; positive bounded faces are inferred street blocks. */
export function inferBlocks(roads: Road[], prefix: string): Area[] {
  const points = new Map<string, Vec2>();
  const graph = new Map<string, Set<string>>();
  const key = (p: Vec2) => p.x + "," + p.z;
  function connect(a: Vec2, b: Vec2) {
    const from = key(a),
      to = key(b);
    points.set(from, a);
    if (!graph.has(from)) graph.set(from, new Set());
    graph.get(from)!.add(to);
  }
  for (const road of roads) {
    if (road.bridge || road.tunnel || road.layer || road.type === "peatonal") continue;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position,
        b = road.nodes[i].position;
      if (key(a) === key(b)) continue;
      connect(a, b);
      connect(b, a);
    }
  }
  const ordered = new Map(
    [...graph].map(([id, neighbours]) => {
      const p = points.get(id)!;
      const angle = (k: string) => Math.atan2(points.get(k)!.z - p.z, points.get(k)!.x - p.x);
      return [id, [...neighbours].sort((a, b) => angle(a) - angle(b))] as const;
    })
  );
  const seen = new Set<string>();
  const areas: Area[] = [];
  for (const [origin, neighbours] of ordered)
    for (const next of neighbours) {
      let a = origin,
        b = next;
      const ring: string[] = [];
      while (!seen.has(a + ":" + b)) {
        seen.add(a + ":" + b);
        ring.push(a);
        const turns = ordered.get(b)!;
        const c = turns[(turns.indexOf(a) + turns.length - 1) % turns.length];
        a = b;
        b = c;
      }
      if (new Set(ring).size !== ring.length || ring.length < 3) continue;
      const polygon = ring.map((k) => points.get(k)!);
      const twiceArea = polygon.reduce((sum, p, i) => {
        const q = polygon[(i + 1) % polygon.length];
        return sum + p.x * q.z - p.z * q.x;
      }, 0);
      if (twiceArea < 100) continue;
      const hash = createHash("sha256")
        .update([...ring].sort().join("|"))
        .digest("hex")
        .slice(0, 16);
      areas.push({ id: prefix + "block_" + hash, type: "manzana", polygon });
    }
  return areas;
}
