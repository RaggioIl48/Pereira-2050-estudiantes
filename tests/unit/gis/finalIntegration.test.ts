import { readFile } from "node:fs/promises";
import { expect, it, vi } from "vitest";
import { buildRoadGraph } from "../../../src/domain/graph/roadGraph";
import circunvalar from "../../../src/domain/world/circunvalar.json";
import { loadWorld } from "../../../src/persistence/loadWorld";
import { drivable, planRoute } from "../../../src/sim/traffic";

it("loads both eastern strips and connects their roads and Circunvalar to the traffic graph", async () => {
  vi.stubGlobal("fetch", async (path: string) => new Response(
    Uint8Array.from(await readFile("public" + path))
  ));
  try {
    const { project } = await loadWorld("/data/pereira-ampliada/");
    expect(project.metadata.bounds?.maxX).toBe(3173.17);
    const graph = buildRoadGraph(project);
    const edges = graph.edges.filter(drivable);
    const east = ["oriente", "calle-3e-este", "oriente-contiguo"].map((sector) =>
      edges.filter((edge) => edge.roadId.startsWith("gis_" + sector + "_"))
    );
    for (const [index, next] of east.slice(1).entries()) {
      const vertices = new Set(east[index].flatMap(({ from, to }) => [from, to]));
      expect(next.length).toBeGreaterThan(0);
      expect(next.some(({ from, to }) => vertices.has(from) || vertices.has(to))).toBe(true);
    }

    const corridor = circunvalar.roads.map(({ id }) => edges.filter((edge) => edge.roadId === id));
    for (const way of corridor) expect(way.length).toBeGreaterThan(0);
    expect(planRoute(graph, corridor[0][0].from, corridor.at(-1)!.at(-1)!.to)).not.toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
}, 30_000);
