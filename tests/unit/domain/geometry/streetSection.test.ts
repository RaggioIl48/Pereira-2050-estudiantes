// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { moveRoadNode } from "../../../../src/domain/commands/roads";
import { computeBridgeDecks } from "../../../../src/domain/geometry/bridges";
import { worldFootprint } from "../../../../src/domain/geometry/footprint";
import { buildStreetSurface, gradeTerrainToStreets, resolveSection, type RoadProfile } from "../../../../src/domain/geometry/gradeProfile";
import { buildSidewalkMesh, layoutSidewalks, SIDEWALK_FACADE_REACH_M, SIDEWALK_OBSTACLE_MARGIN_M } from "../../../../src/domain/geometry/streetSection";
import { heightAt, TerrainGrid } from "../../../../src/domain/terrain";
import { conditionTerrain } from "../../../../src/domain/terrainConditioning";
import { Building, Road, Vec2 } from "../../../../src/domain/types";
import { createWalkWorld } from "../../../../src/domain/walk";
import { CORRIDOR_GRADED_STREETS, DEFAULT_KERB_M, DEFAULT_SIDEWALK_M } from "../../../../src/domain/world/streetGrades";
import { worldToProject, WorldData } from "../../../../src/domain/world/worldToProject";
import { decodeTerrain } from "../../../../src/persistence/loadWorld";
import { readQualitySettings } from "../../../../src/scene/rendering/renderQuality";

const carrera8 = CORRIDOR_GRADED_STREETS.find((g) => g.roadId === "road_osm_402784719")!;
const calle17 = CORRIDOR_GRADED_STREETS.find((g) => g.roadId === "road_osm_543034162")!;
const road = (id: string, width: number, type: Road["type"] = "calle"): Road => ({
  id, type, width, nodes: [{ id: `${id}_a`, position: { x: 0, z: 0 } }, { id: `${id}_b`, position: { x: 100, z: 0 } }],
});

function distanceToPolygon(p: Vec2, polygon: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz;
    const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)) : 0;
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t)));
  }
  return best;
}

describe("street section (CAP-C2)", () => {
  it("uses the CAP-A1 sections, with the cycle lane on the right of Carrera 8", () => {
    const c8 = resolveSection(road("c8", 3.5, "avenida"), carrera8.section);
    expect(c8).toMatchObject({ left: 1.75, right: 3.25, bikeLine: 1.75, sidewalkLeft: 2.5, sidewalkRight: 2, kerb: 0.15, recorded: true });
    // Calle 17 was 10 m wide in the model, which overlapped the footprints: CAP-A1 gives 4 m.
    expect(resolveSection(road("c17", 10), calle17.section)).toMatchObject({ left: 2, right: 2, sidewalkLeft: 1.6, sidewalkRight: 1.4 });
  });

  it("lets an edited road width win over the recorded carriageway", () => {
    expect(resolveSection(road("c17", 6), calle17.section)).toMatchObject({ left: 3, right: 3, sidewalkLeft: 1.6 });
  });

  it("estimates a section from the road type where none was recorded", () => {
    expect(resolveSection(road("x", 8))).toMatchObject({
      left: 4, right: 4, sidewalkLeft: DEFAULT_SIDEWALK_M, sidewalkRight: DEFAULT_SIDEWALK_M, kerb: DEFAULT_KERB_M,
      evidence: "estimated", recorded: false,
    });
    expect(resolveSection(road("p", 6, "peatonal"))).toMatchObject({ sidewalkLeft: 0, sidewalkRight: 0 });
  });

  describe("on a synthetic street", () => {
    const flat: TerrainGrid = { cols: 21, rows: 21, cellSize: 10, minX: -100, minZ: -100, heights: new Float32Array(441) };
    const ground = (x: number, z: number) => heightAt(flat, x, z);
    const street = road("s", 8);
    // A building whose front stands 1.5 m beyond the carriageway edge on the right (+z) side.
    const building: Building = { id: "b", type: "comercial", position: { x: 50, z: 4 + 1.5 + 5 }, rotationDeg: 0, width: 20, depth: 10, height: 9 };
    const surface = buildStreetSurface([street], [], new Map(), ground, [{ roadId: "s" }]);

    it("stops the sidewalk short of a building by the margin", () => {
      const layout = layoutSidewalks(surface, [building], []);
      const { right, left, profile } = layout.roads[0];
      const front = profile.samples.map((s, i) => (Math.abs(s.x - 50) < 8 ? right[i] : NaN)).filter((w) => !Number.isNaN(w));
      expect(front.length).toBeGreaterThan(0);
      for (const w of front) expect(w).toBeCloseTo(1.5 - SIDEWALK_OBSTACLE_MARGIN_M, 6);
      expect(Math.max(...left)).toBeCloseTo(DEFAULT_SIDEWALK_M, 6);
    });

    it("paves up to a facade within reach instead of leaving a strip of terrain", () => {
      // Front 3.5 m beyond the carriageway edge: wider than the 2 m estimate, within reach.
      const far: Building = { ...building, position: { x: 50, z: 4 + 3.5 + 5 } };
      const { right, profile } = layoutSidewalks(surface, [far], []).roads[0];
      const front = profile.samples.map((s, i) => (Math.abs(s.x - 50) < 8 ? right[i] : NaN)).filter((w) => !Number.isNaN(w));
      for (const w of front) expect(w).toBeCloseTo(3.5 - SIDEWALK_OBSTACLE_MARGIN_M, 6);
      // Beyond the reach, an open front keeps the estimated width.
      const open: Building = { ...building, position: { x: 50, z: 4 + SIDEWALK_FACADE_REACH_M + 1 + 5 } };
      const openSide = layoutSidewalks(surface, [open], []).roads[0];
      expect(Math.max(...openSide.right)).toBeCloseTo(DEFAULT_SIDEWALK_M, 6);
    });

    it("lifts the walker onto the sidewalk and keeps them on the carriageway beside it", () => {
      const layout = layoutSidewalks(surface, [], []);
      const walk = createWalkWorld([], [street], new Map(), ground, surface, layout);
      const carriageway = surface.heightAt(20, 0)!;
      expect(walk.surfaceHeight(20, 0, carriageway)).toBeCloseTo(carriageway, 3);
      expect(walk.surfaceHeight(20, 5, carriageway)).toBeCloseTo(carriageway + DEFAULT_KERB_M, 3);
      expect(walk.surfaceHeight(20, -5, carriageway)).toBeCloseTo(carriageway + DEFAULT_KERB_M, 3);
      expect(walk.surfaceHeight(20, 7, carriageway)).toBeCloseTo(ground(20, 7), 3);
    });

    it("builds a sidewalk top, a kerb face and a skirt per side and segment, in two groups", () => {
      const mesh = buildSidewalkMesh(layoutSidewalks(surface, [], []));
      expect(mesh.materialGroups.map((g) => g.kind)).toEqual(["sidewalk", "kerb"]);
      const segments = surface.profiles.get("s")!.samples.length - 1;
      expect(mesh.materialGroups[0].count).toBe(segments * 2 * 6);
      expect(mesh.materialGroups[1].count).toBe(segments * 2 * 2 * 6);
    });
  });

  it("can be switched off with ?sections=0", () => {
    expect(readQualitySettings("").streetSections).toBe(true);
    expect(readQualitySettings("?quality=low").streetSections).toBe(true);
    expect(readQualitySettings("?sections=0").streetSections).toBe(false);
  });
});

describe("corridor sidewalks on the shipped data", () => {
  const data = new URL("../../../../public/data/pereira-ampliada/", import.meta.url);
  const world: WorldData = JSON.parse(readFileSync(new URL("world.json", data), "utf8"));
  const project = worldToProject(world);
  const raw = decodeTerrain(Uint8Array.from(readFileSync(new URL("terrain.bin", data))).buffer, world.terrain, world.meta.bounds);
  const base = conditionTerrain(raw, project.roads, project.waterways ?? [], project.areas);
  const baseGround = (x: number, z: number) => heightAt(base, x, z);
  const junctions = project.junctions ?? [];
  const decks = computeBridgeDecks(project.roads, junctions, baseGround);
  const surface = buildStreetSurface(project.roads, junctions, decks, baseGround, CORRIDOR_GRADED_STREETS);
  const terrain = gradeTerrainToStreets(base, surface);
  const groundAt = (x: number, z: number) => heightAt(terrain, x, z);
  const layout = layoutSidewalks(surface, project.buildings, project.areas);
  const mesh = buildSidewalkMesh(layout);
  const tops: (Vec2 & { y: number })[] = [];
  for (let i = 0; i < mesh.materialGroups[0].count; i++) {
    const v = mesh.indices[i] * 3;
    tops.push({ x: mesh.positions[v], y: mesh.positions[v + 1], z: mesh.positions[v + 2] });
  }

  it("keeps the terrain below every sidewalk, up to the facades", () => {
    let worst = -Infinity;
    for (const p of tops) worst = Math.max(worst, groundAt(p.x, p.z) - p.y);
    expect(worst).toBeLessThanOrEqual(0);
  });
  const footprints = project.buildings
    .filter((b) => tops.some((p) => Math.hypot(p.x - b.position.x, p.z - b.position.z) < Math.max(b.width, b.depth) + 5))
    .map(worldFootprint);

  it("keeps every sidewalk at least 0.1 m outside every building footprint", () => {
    expect(tops.length).toBeGreaterThan(500);
    let closest = Infinity;
    for (const p of tops) for (const f of footprints) closest = Math.min(closest, distanceToPolygon(p, f));
    expect(closest).toBeGreaterThanOrEqual(SIDEWALK_OBSTACLE_MARGIN_M - 0.01);
  });

  it("never lays a sidewalk on its own carriageway", () => {
    for (const road of layout.roads) {
      const { samples, section } = road.profile;
      samples.forEach((s, i) => {
        for (const side of [-1, 1] as const) {
          const width = (side < 0 ? road.left : road.right)[i];
          if (width < 0.4) continue;
          const offset = (side < 0 ? -section.left : section.right) + side * 0.3;
          expect(surface.profileHeightAt(road.roadId, s.x + s.nx * offset, s.z + s.nz * offset)).toBeUndefined();
        }
      });
    }
  });

  it("keeps the kerb along Carrera 8 and drops it to the carriageway at each crossing", () => {
    const c8 = layout.roads.find((r) => r.roadId === "road_osm_402784719")!;
    const { stations, heights, junctionStops } = c8.profile;
    expect(junctionStops.map((s) => Math.round(s.station))).toEqual([0, 95, 188]);
    let outside = 0, withKerb = 0;
    stations.forEach((s, i) => {
      if (Number.isNaN(heights[i])) return;
      const atCrossing = junctionStops.some((stop) => Math.abs(s - stop.station) <= stop.radius);
      if (atCrossing) {
        expect(c8.left[i]).toBe(0);
        expect(c8.right[i]).toBe(0);
        return;
      }
      outside++;
      if (c8.left[i] > 0 && c8.right[i] > 0) withKerb++;
    });
    expect(withKerb / outside).toBeGreaterThan(0.8);
  });

  it("puts the walker's feet on the visible sidewalk", () => {
    const walk = createWalkWorld([], project.roads, decks, groundAt, surface, layout);
    const c8 = layout.roads.find((r) => r.roadId === "road_osm_402784719")!;
    let checked = 0;
    c8.profile.samples.forEach((s, i) => {
      if (c8.left[i] < 1 || c8.left[i - 1] < 1 || i === 0) return;
      const offset = -c8.profile.section.left - c8.left[i] / 2;
      const x = s.x + s.nx * offset, z = s.z + s.nz * offset;
      const top = c8.profile.heights[i] + c8.profile.section.kerb;
      expect(Math.abs(walk.surfaceHeight(x, z, top) - top)).toBeLessThanOrEqual(0.05);
      checked++;
    });
    expect(checked).toBeGreaterThan(10);
  });

  it("regenerates the sidewalks when a node moves", () => {
    // Carrera 8 has no node inside its blocks; move the one just before Calle 17 south, which shifts
    // the axis at station 150 m (between Calles 18 and 17) about 2.4 m south.
    const id = "road_osm_402784719";
    const node = project.roads.find((r) => r.id === id)!.nodes.find((n) => n.id === "node_402784719_0_3")!;
    const before = layout.roads.find((r) => r.roadId === id)!.profile;
    const i = before.stations.findIndex((s) => s >= 150);
    const axis = (p: RoadProfile) => ({ x: p.samples[i].x, z: p.samples[i].z });
    const old = axis(before);
    // On the carriageway before the edit: no sidewalk there.
    expect(surface.profileHeightAt(id, old.x, old.z)).toBeDefined();
    expect(layout.heightAt(old.x, old.z)).toBeUndefined();
    const moved = moveRoadNode(project, id, node.id, { x: node.position.x, z: node.position.z + 4 });
    const movedSurface = buildStreetSurface(moved.roads, moved.junctions ?? [], decks, baseGround, CORRIDOR_GRADED_STREETS);
    const after = layoutSidewalks(movedSurface, moved.buildings, moved.areas);
    const shifted = axis(after.roads.find((r) => r.roadId === id)!.profile);
    expect(Math.hypot(shifted.x - old.x, shifted.z - old.z)).toBeGreaterThan(2);
    // The old axis point is now north of the 1.75 m half-lane: on the regenerated north sidewalk.
    expect(movedSurface.profileHeightAt(id, old.x, old.z)).toBeUndefined();
    expect(after.heightAt(old.x, old.z)).toBeDefined();
  });
});
