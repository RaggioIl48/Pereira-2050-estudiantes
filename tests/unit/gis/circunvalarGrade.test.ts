import { readFile } from "node:fs/promises";
import { beforeAll, expect, it, vi } from "vitest";
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { computeBridgeDecks } from "../../../src/domain/geometry/bridges";
import { buildRoadMesh } from "../../../src/domain/geometry/roadMesh";
import { buildPilotStreetPlan } from "../../../src/domain/geometry/pilotStreetPlan";
import { buildPilotSidewalks } from "../../../src/domain/geometry/pilotSidewalks";
import { buildPilotMarkings } from "../../../src/domain/geometry/pilotMarkings";
import type { StreetKitManifest } from "../../../src/domain/world/streetKit";
import { approachHeights, buildRoadSurface } from "../../../src/domain/geometry/roadSurface";
import { heightAt } from "../../../src/domain/terrain";
import type { Road } from "../../../src/domain/types";
import corridor from "../../../src/domain/world/circunvalar.json";
import { loadWorld } from "../../../src/persistence/loadWorld";
import { useWorldStore } from "../../../src/state/worldStore";
import { useProjectStore } from "../../../src/state/projectStore";
import { demolishRoadById } from "../../../src/state/demolish";
import { buildRoadGraph } from "../../../src/domain/graph/roadGraph";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";

let loaded: Awaited<ReturnType<typeof loadWorld>>;
beforeAll(async () => {
  vi.stubGlobal("fetch", async (path: string) => new Response(Uint8Array.from(await readFile("public" + path))));
  try {
    loaded = await loadWorld("/data/pereira-ampliada/");
  } finally {
    vi.unstubAllGlobals();
  }
}, 30_000);

it("limits the six Circunvalar ways to 12% while keeping all seven junctions and bridge decks aligned", () => {
  const { project, terrain } = loaded;
  const junctions = project.junctions ?? [];
  const pilot = new Set(corridor.roads.map(({ id }) => id));
  const roads = new Map(project.roads.map((road) => [road.id, road]));
  const base = (x: number, z: number) => heightAt(terrain, x, z);
  const initialDecks = computeBridgeDecks(project.roads, junctions, base, approachHeights(project.roads, junctions, base));

  useWorldStore.getState().setReady(terrain, project.roads, junctions);
  const { groundAt, streets } = useWorldStore.getState();
  const decks = computeBridgeDecks(project.roads, junctions, groundAt, approachHeights(project.roads, junctions, groundAt, streets));
  const levelled = buildRoadSurface(project.roads, junctions, groundAt, decks, streets);
  const profileOf = (road: Road) => streets!.profiles.get(road.id) ?? levelled.profileOf(road)!;
  const pavementGaps = (road: Road) => {
    let min = Infinity, max = -Infinity;
    const mesh = buildRoadMesh([road], decks, groundAt, false, streets ?? undefined, levelled);
    const pavement = mesh.materialGroups.find(({ kind }) => kind === "pavement")!;
    for (let i = pavement.start; i < pavement.start + pavement.count; i += 3) {
      const corners = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
      for (const weights of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]]) {
        const [x, y, z] = [0, 1, 2].map((axis) => corners.reduce((sum, index, k) => sum + weights[k] * mesh.positions[index * 3 + axis], 0));
        const clearance = y - groundAt(x, z);
        min = Math.min(min, clearance);
        max = Math.max(max, clearance);
      }
    }
    return { min, max };
  };

  let maxGrade = 0;
  for (const id of pilot) {
    const road = roads.get(id)!;
    const { stations, heights } = profileOf(road);
    for (let i = 1; i < heights.length; i++) {
      maxGrade = Math.max(maxGrade, Math.abs(heights[i] - heights[i - 1]) / (stations[i] - stations[i - 1]));
    }
  }
  expect(maxGrade).toBeLessThanOrEqual(0.12001);
  const connected = junctions.filter((junction) => junction.members.some(({ roadId }) => pilot.has(roadId)));
  expect(connected).toHaveLength(7);
  for (const junction of connected) {
    const heights = junction.members.map(({ roadId, nodeId }) => {
      const road = roads.get(roadId)!;
      const { x, z } = road.nodes.find(({ id }) => id === nodeId)!.position;
      const profile = profileOf(road);
      const index = profile.samples.findIndex((sample) => Math.hypot(sample.x - x, sample.z - z) < 0.001);
      return profile.heights[index];
    });
    expect(Math.max(...heights) - Math.min(...heights), junction.id).toBeLessThan(0.01);
  }
  for (const id of new Set(connected.flatMap((junction) => junction.members.map((member) => member.roadId)))) {
    const { min, max } = pavementGaps(roads.get(id)!);
    expect(min, id).toBeGreaterThanOrEqual(-0.02);
    if (pilot.has(id)) expect(max, id).toBeLessThan(0.85);
  }
  // The skewed end rows at La Julia left a wedge of bare ground inside the carriageway.
  const exit = [roads.get("road_osm_560104833")!, roads.get("road_osm_375279944")!];
  const mesh = buildRoadMesh(exit, decks, groundAt, false, streets ?? undefined, levelled);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(mesh.positions, 3));
  geometry.setIndex(new BufferAttribute(mesh.indices, 1));
  const x = 861.022, z = 680.192;
  const ray = new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0));
  const hit = ray.intersectObject(new Mesh(geometry))[0];
  geometry.dispose();
  expect(hit?.point.y).toBeCloseTo(14.591, 2);
  expect(streets?.heightAt(x, z)).toBeCloseTo(hit.point.y, 3);
  // No bridge is within the pilot earthworks. Compare the nearest one to the conditioned base.
  const nearbyBridge = roads.get("road_osm_1057225862")!;
  expect(nearbyBridge.bridge).toBe(true);
  for (const { id } of nearbyBridge.nodes) expect(decks.get(id)).toBe(initialDecks.get(id));
});
it("renders one pilot carriageway, joins sidewalks and places metric crossings in the shipped world", async () => {
  const { project, terrain } = loaded;
  const junctions = project.junctions ?? [];
  useWorldStore.getState().setReady(terrain, project.roads, junctions);
  const { groundAt, streets } = useWorldStore.getState();
  const decks = computeBridgeDecks(project.roads, junctions, groundAt, approachHeights(project.roads, junctions, groundAt, streets));
  const levelled = buildRoadSurface(project.roads, junctions, groundAt, decks, streets);
  const plan = buildPilotStreetPlan(project.roads, junctions, streets ?? undefined)!;
  expect([...plan.roads].slice(0, corridor.roads.length)).toEqual(corridor.roads.map(({ id }) => id));
  const approved = new Set(corridor.roads.map(({ id }) => id));
  const crossings = plan.junctions.filter(({ arms }) => arms.length > 2 && arms.some(({ road }) => approved.has(road.id)));
  expect(crossings).toHaveLength(4);
  const roads = project.roads.filter(({ id }) => plan.roads.has(id) || plan.approaches.has(id));
  const pavement = buildRoadMesh(roads, decks, groundAt, false, streets ?? undefined, levelled, plan);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(pavement.positions, 3));
  const indices = pavement.materialGroups
    .filter(({ kind }) => kind === "pavement" || kind === "pilotPavement")
    .flatMap(({ start, count }) => Array.from(pavement.indices.subarray(start, start + count)));
  geometry.setIndex(indices);
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(geometry, material);
  for (const { position, arms } of crossings) {
    const { outgoing } = arms.find(({ road }) => plan.roads.has(road.id))!;
    for (const [along, lateral] of [[1.19, 2.17], [2.23, -3.17], [0.32, 0.791]]) {
      const x = position.x + along * outgoing.x - lateral * outgoing.z;
      const z = position.z + along * outgoing.z + lateral * outgoing.x;
      const hits = new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(mesh);
      expect(hits, `${x},${z}`).toHaveLength(1);
      expect(hits[0].point.y - groundAt(x, z)).toBeGreaterThan(-0.02);
      expect(hits[0].point.y).toBeCloseTo(streets!.heightAt(x, z)!, 2);
    }
  }
  const exit = new Raycaster(new Vector3(861.022, 100, 680.192), new Vector3(0, -1, 0)).intersectObject(mesh);
  expect(exit).toHaveLength(1);
  expect(exit[0].point.y).toBeCloseTo(14.591, 2);
  geometry.dispose();
  material.dispose();

  const sidewalks = buildPilotSidewalks(plan, streets!, project.buildings, project.areas, groundAt, levelled);
  const sidewalk = sidewalks.patches.concrete.positions;
  expect(sidewalk.length).toBeGreaterThan(10_000);
  let minClearance = Infinity;
  for (let i = 0; i < sidewalk.length; i += 9) {
    const x = (sidewalk[i] + sidewalk[i + 3] + sidewalk[i + 6]) / 3;
    const z = (sidewalk[i + 2] + sidewalk[i + 5] + sidewalk[i + 8]) / 3;
    const y = sidewalks.heightAt(x, z);
    expect(y).toBeDefined();
    const clearance = y! - groundAt(x, z);
    minClearance = Math.min(minClearance, clearance);
  }
  expect(minClearance).toBeGreaterThan(0.02);
  // Two short ways meet at a bend. The outside sidewalk spans the same bevel as the asphalt seam.
  const bend = plan.junctions.find(({ arms }) => arms.length === 2 &&
    arms.some(({ road }) => road.id === "road_osm_1575107895"))!;
  const [a, b] = bend.arms;
  const aProfile = streets!.profiles.get(a.road.id)!, bProfile = streets!.profiles.get(b.road.id)!;
  const aRow = a.atStart ? aProfile.samples[0] : aProfile.samples.at(-1)!;
  const bRow = b.atStart ? bProfile.samples[0] : bProfile.samples.at(-1)!;
  const sign = a.atStart === b.atStart ? -1 : 1;
  const nx = (aRow.nx + bRow.nx * sign) / 2, nz = (aRow.nz + bRow.nz * sign) / 2;
  const side = nx * a.outgoing.x + nz * a.outgoing.z < 0 ? 1 : -1;
  const x = bend.position.x + nx * side * 6.2, z = bend.position.z + nz * side * 6.2;
  const y = a.atStart ? aProfile.heights[0] : aProfile.heights[aProfile.heights.length - 1];
  expect(sidewalks.heightAt(x, z)).toBeCloseTo(y + aProfile.section.kerb, 4);
  expect(sidewalks.patches.curb.positions.length).toBeGreaterThan(0);
  expect(sidewalks.patches.verge.positions.length).toBeGreaterThan(0);
  const manifest = JSON.parse(await readFile("public/textures/street-kit/textures-manifest.json", "utf8")) as StreetKitManifest;
  const markings = buildPilotMarkings(plan, streets!, manifest, levelled, groundAt);
  expect(markings.crossings).toBe(7);
  const zebra = markings.patches.get("decal_paso_cebra")!;
  expect(Math.max(...zebra.uvs.filter((_, i) => i % 2 === 0))).toBe(3);
  expect(Math.max(...zebra.uvs.filter((_, i) => i % 2 === 1))).toBeCloseTo(1, 8);
  expect(markings.patches.get("decal_linea_carril_blanca_discontinua")!.positions.length).toBeGreaterThan(0);
});

it("removes and restores a real Circunvalar way in the pavement plan, grading and traffic graph", () => {
  const roadId = "road_osm_560104833";
  const { project, terrain } = loaded;
  const junctions = project.junctions ?? [];
  const snapshot = JSON.stringify({ roads: project.roads, junctions });
  const world = useWorldStore.getState();
  const store = useProjectStore.getState;
  store().setProject(project);
  const reference = store().project;
  world.setReady(terrain, reference.roads, junctions);
  const originalProfile = useWorldStore.getState().streets!.profiles.get(roadId);
  expect(originalProfile).toBeDefined();
  expect(buildRoadGraph(reference).edges.some((edge) => edge.roadId === roadId)).toBe(true);

  expect(demolishRoadById(roadId)).toBe(true);
  const proposal = store().project;
  world.applyStreetGrades(proposal.roads, proposal.junctions ?? []);
  const removed = useWorldStore.getState().streets!;
  const removedTerrain = useWorldStore.getState().terrain!.heights;
  const plan = buildPilotStreetPlan(proposal.roads, proposal.junctions ?? [], removed);
  expect(proposal.roads.some(({ id }) => id === roadId)).toBe(false);
  expect(removed.profiles.has(roadId)).toBe(false);
  expect(plan?.roads.has(roadId)).toBe(false);
  expect(plan?.junctions.some(({ arms }) => arms.some(({ road }) => road.id === roadId))).toBe(false);
  expect(buildRoadGraph(proposal).edges.some((edge) => edge.roadId === roadId)).toBe(false);

  const reloaded = parseProject(serializeProject(proposal, "2026-11-23T00:00:00.000Z"));
  expect(reloaded.ok).toBe(true);
  if (!reloaded.ok) throw new Error(reloaded.errors.join("\n"));
  world.setReady(terrain, reloaded.project.roads, reloaded.project.junctions ?? []);
  expect(useWorldStore.getState().streets!.profiles.has(roadId)).toBe(false);
  expect(useWorldStore.getState().terrain!.heights).toEqual(removedTerrain);

  store().undo();
  const restored = store().project;
  expect(restored).toBe(reference);
  world.applyStreetGrades(restored.roads, restored.junctions ?? []);
  const restoredStreets = useWorldStore.getState().streets!;
  expect(restoredStreets.profiles.get(roadId)?.heights).toEqual(originalProfile?.heights);
  expect(buildPilotStreetPlan(restored.roads, restored.junctions ?? [], restoredStreets)?.roads.has(roadId)).toBe(true);
  expect(buildRoadGraph(restored).edges.some((edge) => edge.roadId === roadId)).toBe(true);
  expect(JSON.stringify({ roads: project.roads, junctions })).toBe(snapshot);
}, 30_000);
