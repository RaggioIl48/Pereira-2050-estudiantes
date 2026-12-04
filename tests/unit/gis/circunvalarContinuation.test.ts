import { readFile } from "node:fs/promises";
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { beforeAll, expect, it, vi } from "vitest";
import { moveRoadNode, updateRoad } from "../../../src/domain/commands/roads";
import { computeBridgeDecks } from "../../../src/domain/geometry/bridges";
import { buildStreetSurface } from "../../../src/domain/geometry/gradeProfile";
import { buildPilotMarkings } from "../../../src/domain/geometry/pilotMarkings";
import { buildPilotSidewalks, sidewalkHeight } from "../../../src/domain/geometry/pilotSidewalks";
import { buildRoadMesh } from "../../../src/domain/geometry/roadMesh";
import { buildRoadSurface } from "../../../src/domain/geometry/roadSurface";
import { heightAt } from "../../../src/domain/terrain";
import { GRADED_STREETS } from "../../../src/domain/world/streetGrades";
import type { StreetKitManifest } from "../../../src/domain/world/streetKit";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";
import { buildPilotStreetPlan } from "../../../src/domain/geometry/pilotStreetPlan";
import { buildRoadGraph } from "../../../src/domain/graph/roadGraph";
import { loadWorld } from "../../../src/persistence/loadWorld";
import { useWorldStore } from "../../../src/state/worldStore";

const extension = "road_osm_375279944";
let loaded: Awaited<ReturnType<typeof loadWorld>>;

beforeAll(async () => {
  vi.stubGlobal("fetch", async (path: string) => new Response(Uint8Array.from(await readFile("public" + path))));
  try {
    loaded = await loadWorld("/data/pereira-ampliada/");
  } finally {
    vi.unstubAllGlobals();
  }
}, 30_000);

it("continues the La Julia finish to Carrera 15 on the five existing OSM road edges", async () => {
  const { project, terrain } = loaded;
  const junctions = project.junctions ?? [];
  const graph = buildRoadGraph(project);
  const edges = graph.edges.filter(({ roadId }) => roadId === extension);
  expect(edges).toHaveLength(5);
  expect(edges.reduce((sum, edge) => sum + edge.length, 0)).toBeCloseTo(80.16, 2);
  expect(graph.adjacency.get("jct_osm_881241230")!.map(({ roadId }) => roadId)).toContain("road_osm_560104833");
  expect(graph.adjacency.get("jct_osm_881195526")!.map(({ roadId }) => roadId)).toContain("road_osm_76460685");
  expect(graph.adjacency.get("jct_osm_881263487")!.map(({ roadId }) => roadId)).toEqual(
    expect.arrayContaining(["road_osm_835949023", "road_osm_375279945", extension]),
  );

  useWorldStore.getState().setReady(terrain, project.roads, junctions);
  const { groundAt, streets } = useWorldStore.getState();
  const plan = buildPilotStreetPlan(project.roads, junctions, streets!)!;
  expect(plan.roads.has(extension)).toBe(true);
  const profile = streets!.profiles.get(extension)!;
  expect(profile.points.filter(({ source }) => source === "junction")).toHaveLength(3);
  const grades = Array.from(profile.heights.slice(1), (height, i) =>
    Math.abs(height - profile.heights[i]) / (profile.stations[i + 1] - profile.stations[i]));
  expect(Math.max(...grades)).toBeLessThanOrEqual(0.12001);
  const baseGround = (x: number, z: number) => heightAt(terrain, x, z);
  const baseline = buildStreetSurface(project.roads, junctions,
    computeBridgeDecks(project.roads, junctions, baseGround), baseGround,
    GRADED_STREETS.filter(({ roadId }) => roadId !== extension));
  for (const [id, approved] of baseline.profiles) expect(streets!.profiles.get(id)?.heights, id).toEqual(approved.heights);

  const decks = computeBridgeDecks(project.roads, junctions, groundAt);
  const levelled = buildRoadSurface(project.roads, junctions, groundAt, decks, streets!);
  const roads = project.roads.filter(({ id }) => plan.roads.has(id) || plan.approaches.has(id));
  const pavement = buildRoadMesh(roads, decks, groundAt, false, streets!, levelled, plan);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(pavement.positions, 3));
  geometry.setIndex(pavement.materialGroups.filter(({ kind }) => kind === "pilotPavement" || kind === "pavement")
    .flatMap(({ start, count }) => Array.from(pavement.indices.subarray(start, start + count))));
  const surfaceMaterial = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(geometry, surfaceMaterial);
  const sidewalks = buildPilotSidewalks(plan, streets!, project.buildings, project.areas, groundAt, levelled);
  let sidewalkSamples = 0;
  for (let i = 1; i < profile.samples.length; i++) {
    const a = profile.samples[i - 1], b = profile.samples[i];
    for (const offset of [-4.67, -2.77, 0.13, 2.27, 4.71]) {
      const x = (a.x + b.x + (a.nx + b.nx) * offset) / 2;
      const z = (a.z + b.z + (a.nz + b.nz) * offset) / 2;
      const hits = new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(mesh);
      expect(hits, x + ", " + z).toHaveLength(1);
      expect(hits[0].point.y - groundAt(x, z)).toBeGreaterThan(-0.02);
      expect(hits[0].point.y).toBeCloseTo(streets!.profileHeightAt(extension, x, z)!, 2);
    }
    for (const side of [-1, 1]) {
      const x = b.x + b.nx * side * 6.1, z = b.z + b.nz * side * 6.1;
      const walkY = sidewalks.heightAt(x, z);
      if (walkY === undefined) continue;
      expect(walkY).toBeGreaterThanOrEqual(groundAt(x, z) - 0.03);
      sidewalkSamples++;
    }
  }
  expect(sidewalkSamples).toBeGreaterThan(profile.samples.length);


  const manifest = JSON.parse(await readFile("public/textures/street-kit/textures-manifest.json", "utf8")) as StreetKitManifest;
  const markings = buildPilotMarkings(plan, streets!, manifest, levelled, groundAt);
  const zebra = markings.patches.get("decal_paso_cebra")!.positions;
  const zebraHeight = sidewalkHeight(zebra);
  expect(markings.crossings).toBe(7);
  expect(zebraHeight(871.92, 695)).toBeDefined();
  expect(zebraHeight(873.2, 690.35)).toBeDefined();
  expect(zebraHeight(919.22, 735.68)).toBeUndefined();
  let markedFaces = 0;
  for (let i = 0; i < zebra.length; i += 9) {
    const x = (zebra[i] + zebra[i + 3] + zebra[i + 6]) / 3;
    const y = (zebra[i + 1] + zebra[i + 4] + zebra[i + 7]) / 3;
    const z = (zebra[i + 2] + zebra[i + 5] + zebra[i + 8]) / 3;
    if (Math.hypot(x - 872, z - 692) > 11) continue;
    const [hit] = new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(mesh);
    expect(y - hit.point.y, x + ", " + z).toBeCloseTo(0.008, 3);
    markedFaces++;
  }
  expect(markedFaces).toBeGreaterThan(20);
  geometry.dispose();
  surfaceMaterial.dispose();
  expect(markings.patches.get("decal_linea_doble_amarilla")!.positions.length).toBeGreaterThan(0);
});

it("grades a moved node and fits markings to a narrowed road after a v3 export and import", async () => {
  const { project, terrain } = loaded;
  const road = project.roads.find(({ id }) => id === extension)!;
  const node = road.nodes[4];
  const position = { x: node.position.x + 0.4, z: node.position.z - 0.2 };
  const edited = updateRoad(moveRoadNode(project, road.id, node.id, position), road.id, { width: 2 });
  const saved = parseProject(serializeProject(edited, "2026-11-24T00:00:00.000Z"));
  if (!saved.ok) throw new Error(saved.errors.join("\n"));
  const restored = saved.project.roads.find(({ id }) => id === extension)!;
  expect(restored).toMatchObject({ osmId: 375279944, width: 2 });
  expect(restored.nodes[4].position).toEqual(position);
  useWorldStore.getState().setReady(terrain, saved.project.roads, saved.project.junctions);
  expect(useWorldStore.getState().streets!.profiles.get(extension)?.samples).toEqual(
    expect.arrayContaining([expect.objectContaining(position)]),
  );
  const streets = useWorldStore.getState().streets!;
  const plan = buildPilotStreetPlan(saved.project.roads, saved.project.junctions ?? [], streets)!;
  const manifest = JSON.parse(await readFile("public/textures/street-kit/textures-manifest.json", "utf8")) as StreetKitManifest;
  const markings = buildPilotMarkings(plan, streets, manifest);
  expect(markings.patches.get("decal_linea_doble_amarilla")!.positions.some(
    (value, i) => i % 3 === 0 && value > 870 && value < 917,
  )).toBe(false);
  expect(markings.patches.get("decal_linea_carril_blanca_discontinua")!.positions.some(
    (value, i) => i % 3 === 0 && value > 870 && value < 917,
  )).toBe(false);
  expect(road.nodes[4].position).not.toEqual(position);
});

it("extends the continuous avenue to Calle 8 with one mapped zebra and preserves the previous grades", async () => {
  const id = "road_osm_375279945";
  const { project, terrain } = loaded;
  const junctions = project.junctions ?? [];
  const graph = buildRoadGraph(project);
  const edges = graph.edges.filter(({ roadId }) => roadId === id);
  expect(edges).toHaveLength(5);
  expect(edges.reduce((sum, edge) => sum + edge.length, 0)).toBeCloseTo(102.59, 2);
  for (const [junction, connection] of [
    ["jct_osm_881263487", "road_osm_375279944"],
    ["jct_osm_5099558032", "road_osm_523926230"],
    ["jct_osm_881196005", "road_osm_541950713"],
  ]) {
    expect(graph.adjacency.get(junction)?.map(({ roadId }) => roadId)).toEqual(expect.arrayContaining([id, connection]));
  }

  useWorldStore.getState().setReady(terrain, project.roads, junctions);
  const { groundAt, streets } = useWorldStore.getState();
  const plan = buildPilotStreetPlan(project.roads, junctions, streets!)!;
  expect(plan.roads.has(id)).toBe(true);
  expect(plan.roads.has("road_osm_541950713")).toBe(false);
  const profile = streets!.profiles.get(id)!;
  expect(profile.points.filter(({ source }) => source === "junction")).toHaveLength(3);
  const grades = Array.from(profile.heights.slice(1), (height, i) =>
    Math.abs(height - profile.heights[i]) / (profile.stations[i + 1] - profile.stations[i]));
  expect(Math.max(...grades)).toBeLessThanOrEqual(0.12001);
  const baseGround = (x: number, z: number) => heightAt(terrain, x, z);
  const baseline = buildStreetSurface(project.roads, junctions,
    computeBridgeDecks(project.roads, junctions, baseGround), baseGround,
    GRADED_STREETS.filter(({ roadId }) => roadId !== id));
  for (const [roadId, previous] of baseline.profiles) {
    expect(streets!.profiles.get(roadId)?.heights, roadId).toEqual(previous.heights);
  }

  const decks = computeBridgeDecks(project.roads, junctions, groundAt);
  const levelled = buildRoadSurface(project.roads, junctions, groundAt, decks, streets!);
  const local = project.roads.filter(({ id }) => plan.roads.has(id) || plan.approaches.has(id));
  const pavement = buildRoadMesh(local, decks, groundAt, false, streets!, levelled, plan);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(pavement.positions, 3));
  geometry.setIndex(pavement.materialGroups.filter(({ kind }) => kind === "pilotPavement" || kind === "pavement")
    .flatMap(({ start, count }) => Array.from(pavement.indices.subarray(start, start + count))));
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(geometry, material);
  try {
    for (let i = 1; i < profile.samples.length; i++) {
      const a = profile.samples[i - 1], b = profile.samples[i];
      for (const offset of [-4.67, -2.77, 0.13, 2.27, 4.71]) {
        const x = (a.x + b.x + (a.nx + b.nx) * offset) / 2;
        const z = (a.z + b.z + (a.nz + b.nz) * offset) / 2;
        const hits = new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(mesh);
        expect(hits, x + ", " + z).toHaveLength(1);
        expect(hits[0].point.y - groundAt(x, z)).toBeGreaterThan(-0.02);
        expect(hits[0].point.y).toBeCloseTo(streets!.profileHeightAt(id, x, z)!, 2);
      }
    }
  } finally {
    geometry.dispose();
    material.dispose();
  }

  const sidewalks = buildPilotSidewalks(plan, streets!, project.buildings, project.areas, groundAt, levelled);
  const last = profile.samples.at(-1)!;
  expect([-1, 1].some((side) => sidewalks.heightAt(last.x + last.nx * side * 6, last.z + last.nz * side * 6) !== undefined)).toBe(true);
  const manifest = JSON.parse(await readFile("public/textures/street-kit/textures-manifest.json", "utf8")) as StreetKitManifest;
  const markings = buildPilotMarkings(plan, streets!, manifest, levelled, groundAt);
  const zebra = sidewalkHeight(markings.patches.get("decal_paso_cebra")!.positions);
  expect(zebra(978.3, 784.8)).toBeCloseTo(streets!.profileHeightAt(id, 978.3, 784.8)! + 0.008, 3);
  expect(zebra(981.39, 787.45)).toBeUndefined();
});
