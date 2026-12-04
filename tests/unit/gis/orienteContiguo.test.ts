import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import catalog from "../../../src/domain/world/sectorCatalog.json";
import type { WorldData } from "../../../src/domain/world/worldToProject";

const root = "public/data/pereira-ampliada/sectors/";
function load(id: string) {
  return JSON.parse(readFileSync(root + id + "/sector.json", "utf8")) as Omit<
    WorldData,
    "buildings"
  > & {
    buildings: (WorldData["buildings"][number] & { osmId: number })[];
    extraCols: number;
  };
}
function edges(roads: WorldData["roads"]) {
  return roads.flatMap((road) => {
    const points = road.nodes.map((n) => [n.position.x, n.position.z].join(","));
    return points.slice(1).map((end, i) => [points[i], end].sort().join("|"));
  });
}

it("continues Calle 8 across the Calle 3E boundary without repeating footprints or road edges", () => {
  const id = "oriente-contiguo";
  const previous = load("calle-3e-este");
  const next = load(id);
  const index = catalog.findIndex((entry) => entry.id === id);
  expect(index).toBeGreaterThan(0);
  expect(catalog[index - 1].id).toBe("calle-3e-este");
  expect(catalog[index].before).toEqual(catalog[index - 1].bounds);
  const oldWays = new Set(previous.buildings.map((b) => b.osmId));
  expect(new Set(next.buildings.map((b) => b.osmId)).size).toBe(1155);
  expect(next.buildings.every((b) => !oldWays.has(b.osmId) && b.height > 0)).toBe(true);
  const oldEdges = new Set(edges(previous.roads));
  expect(edges(next.roads).filter((edge) => oldEdges.has(edge))).toEqual([]);
  const previousRoads = new Set(previous.roads.map((r) => r.id));
  const seams = next.junctions.filter((j) => j.members.some((m) => previousRoads.has(m.roadId)));
  expect(seams).toHaveLength(7);
  const positions = new Map(
    [...previous.roads, ...next.roads].flatMap((r) =>
      r.nodes.map((n) => [n.id, n.position] as const)
    )
  );
  for (const j of seams) {
    const first = positions.get(j.members[0].nodeId);
    expect(first).toBeDefined();
    for (const n of j.members) expect(positions.get(n.nodeId)).toEqual(first);
  }
  expect(next.areas).toHaveLength(7);
  expect(next.roads).toHaveLength(66);
  expect(readFileSync(root + id + "/east.bin").length).toBe(435 * next.extraCols * 2);
});
