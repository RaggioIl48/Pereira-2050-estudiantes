import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { listPlaces } from "../../../src/domain/world/places";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { ZONES, resolveZones } from "../../../src/domain/world/zones";
import { circunvalarFurniture } from "../../../src/scene/circunvalarFurniture";
import evidence from "../../../src/domain/world/circunvalar.json";

const world: WorldData = JSON.parse(
  readFileSync("public/data/pereira-ampliada/world.json", "utf8")
);
const project = worldToProject(world);

it("navigates to both existing park areas and applies corridor facade zones", () => {
  const ids = ["circunvalar-fundadores", "circunvalar-la-julia"];
  expect(listPlaces(project).filter((p) => ids.includes(p.id))).toHaveLength(2);
  expect(resolveZones(ZONES, project.areas).filter((z) => ids.includes(z.zone.id))).toHaveLength(2);
  expect(
    circunvalarFurniture(project.areas)
      .map((p) => p.kind)
      .sort()
  ).toEqual(["bench", "bench", "bench", "bin"]);
  expect(circunvalarFurniture([])).toEqual([]);
});
it("follows unique mapped edges through shared junctions at grade from Fundadores to La Julia", () => {
  const seen = new Set<string>();
  let distance = 0;
  for (const [i, source] of evidence.roads.entries()) {
    const road = world.roads.find((r) => r.id === source.id)!;
    expect(road.label).toBe("Avenida Circunvalar");
    expect([road.layer, road.bridge, road.tunnel]).toEqual([0, false, false]);
    if (i) {
      const previous = evidence.roads[i - 1];
      expect(previous.to).toBe(source.from);
      const last = world.roads.find((r) => r.id === previous.id)!.nodes.at(-1)!;
      expect(last.position).toEqual(road.nodes[0].position);
      expect(
        world.junctions.some((j) =>
          [last.id, road.nodes[0].id].every((id) => j.members.some((n) => n.nodeId === id))
        )
      ).toBe(true);
    }
    road.nodes.slice(1).forEach((node, i) => {
      const a = road.nodes[i].position,
        b = node.position;
      const key = [JSON.stringify(a), JSON.stringify(b)].sort().join("|");
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      distance += Math.hypot(a.x - b.x, a.z - b.z);
    });
  }
  expect(distance).toBeCloseTo(327.72, 1);
});
