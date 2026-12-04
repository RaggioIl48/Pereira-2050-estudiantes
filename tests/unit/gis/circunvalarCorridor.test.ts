import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { buildingBase } from "../../../src/domain/geometry/foundation";
import { GRADED_STREETS } from "../../../src/domain/world/streetGrades";
import {
  CIRCUNVALAR_CORRIDOR_BOUNDS, CIRCUNVALAR_CORRIDOR_CHAIN, CIRCUNVALAR_CORRIDOR_CONNECTIONS,
  CIRCUNVALAR_CORRIDOR_GRADED_STREETS, PARQUE_ARBOLEDA_EAST_ACCESS,
} from "../../../src/domain/world/circunvalarCorridor";
import { loadWorld } from "../../../src/persistence/loadWorld";
import { useWorldStore } from "../../../src/state/worldStore";
import { loadCorridorWorld, type CorridorWorld } from "../../../scripts/evidence/circunvalar-corridor/load";
import {
  analyseProfile, CAR_RULES, inBounds, junctionSpread, orderChain, pavementSurface, reverseChain, sampleChain,
} from "../../../scripts/evidence/circunvalar-corridor/metrics";

// Avenida Circunvalar between Calle 8 and Calle 1 (Parque Arboleda – Comfamiliar – Parque La Rebeca),
// docs/evidence/G1/CIRCUNVALAR-VIAL/README.md. The wheel heights are read on the drawn pavement, the
// same triangles the vehicle collides with.
const LANE_OFFSET_M = 2.6;
/** Closed dips the terrain itself has: Parque Arboleda valley, Av. Juan B. Gutiérrez, east of Comfamiliar. */
const TERRAIN_DIPS = [217, 412, 597];

let world: CorridorWorld;
let surface: ReturnType<typeof pavementSurface>["surface"];
let chain: ReturnType<typeof orderChain>;

beforeAll(() => {
  world = loadCorridorWorld(GRADED_STREETS);
  const roadsById = new Map(world.project.roads.map((road) => [road.id, road]));
  chain = orderChain(roadsById, CIRCUNVALAR_CORRIDOR_CHAIN);
  const nearby = world.project.roads.filter((road) => road.nodes.some((n) => inBounds(n.position, CIRCUNVALAR_CORRIDOR_BOUNDS)));
  surface = pavementSurface(nearby, world.decks, world.groundAt, world.streets, world.levelled,
    { roads: world.project.roads, junctions: world.junctions }).surface;
}, 120_000);

const drive = (reverse: boolean, offset: number) =>
  analyseProfile(sampleChain(reverse ? reverseChain(chain) : chain, 0.5, { ...world, wheels: surface }, offset));

describe("Avenida Circunvalar, Parque Arboleda – Parque La Rebeca", () => {
  it("builds the same street surface as the application", async () => {
    vi.stubGlobal("fetch", async (path: string) => new Response(Uint8Array.from(await readFile("public" + path))));
    try {
      const { project, terrain } = await loadWorld("/data/pereira-ampliada/");
      useWorldStore.getState().setReady(terrain, project.roads, project.junctions ?? []);
    } finally {
      vi.unstubAllGlobals();
    }
    const { streets } = useWorldStore.getState();
    for (const roadId of CIRCUNVALAR_CORRIDOR_CHAIN) {
      expect(Array.from(streets!.profiles.get(roadId)!.heights)).toEqual(Array.from(world.streets.profiles.get(roadId)!.heights));
    }
  }, 60_000);

  it.each([
    ["A, Parque La Rebeca to Parque Arboleda", true],
    ["B, Parque Arboleda to Parque La Rebeca", false],
  ])("drives %s in its lane without steps, humps or steep ramps", (_, reverse) => {
    const findings = drive(reverse as boolean, LANE_OFFSET_M);
    expect(findings.lengthM).toBeGreaterThan(800);
    expect(Math.abs(findings.maxGrade10m.grade)).toBeLessThanOrEqual(0.13);
    expect(findings.maxGradeBreak.delta).toBeLessThanOrEqual(0.08);
    expect(findings.maxWheelStep.step).toBeLessThan(0.1);
    expect(findings.maxWheelStep.step).toBeLessThan(CAR_RULES.stepUp);
    expect(findings.maxWheelProfileGap).toBeLessThan(0.25);
  });

  it("keeps the centreline on its designed profile and only the terrain's own dips", () => {
    const findings = drive(false, 0);
    expect(findings.maxWheelStep.step).toBeLessThan(0.05);
    expect(findings.maxWheelProfileGap).toBeLessThan(0.1);
    for (const dip of findings.dips) {
      expect(TERRAIN_DIPS.some((s) => Math.abs(s - dip.s) < 10), `dip at s = ${dip.s}`).toBe(true);
    }
  });

  it("leaves no crack in the carriageway where the avenue bends and changes width at a joint", () => {
    // jct_osm_5239960341 (10.5 m to 7 m, a 3° bend): drive A fell 0.32 m into the open wedge.
    const chainIds = new Set<string>(CIRCUNVALAR_CORRIDOR_CHAIN);
    const roadsById = new Map(world.project.roads.map((road) => [road.id, road]));
    const joints = world.junctions.filter((j) => j.members.filter((m) => chainIds.has(m.roadId)).length === 2);
    expect(joints).toHaveLength(CIRCUNVALAR_CORRIDOR_CHAIN.length - 1);
    const cracks = new Map<string, number>();
    const crack = (id: string) => cracks.set(id, (cracks.get(id) ?? 0) + 1);
    // An opening at least 1 cm across, not a point on a shared vertex or edge.
    const open = (x: number, z: number) => [[0, 0], [0.01, 0], [0, 0.01]].every(([ox, oz]) => !surface.heightsAt(x + ox, z + oz).length);
    for (const joint of joints) {
      for (const { roadId, nodeId } of joint.members.filter((m) => chainIds.has(m.roadId))) {
        const road = roadsById.get(roadId)!;
        const end = road.nodes[0].id === nodeId ? 0 : road.nodes.length - 1;
        const a = road.nodes[end].position, b = road.nodes[end === 0 ? 1 : end - 1].position;
        const length = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
        const half = road.width / 2 - 0.3;
        // The first metre of the carriageway past the joint, every 2 cm.
        for (let s = 0.01; s < Math.min(1, length); s += 0.02) {
          for (let o = -half; o <= half; o += 0.02) {
            const x = a.x + dx * s - dz * o, z = a.z + dz * s + dx * o;
            if (open(x, z)) crack(`${joint.id} ${roadId}`);
          }
        }
      }
      // Around the joint node, out to the narrower half carriageway: the outer wedge of the bend.
      const members = joint.members.filter((m) => chainIds.has(m.roadId)).map(({ roadId, nodeId }) => roadsById.get(roadId)!.nodes.find((n) => n.id === nodeId)!.position);
      const radius = Math.min(...joint.members.filter((m) => chainIds.has(m.roadId)).map((m) => roadsById.get(m.roadId)!.width / 2)) - 0.3;
      for (let dx = -radius; dx <= radius; dx += 0.02) {
        for (let dz = -radius; dz <= radius; dz += 0.02) {
          const x = members[0].x + dx, z = members[0].z + dz;
          if (Math.hypot(dx, dz) <= radius && open(x, z)) crack(joint.id);
        }
      }
    }
    // Points of the 2 cm grid without pavement, by joint.
    expect(Object.fromEntries(cracks)).toEqual({});
  });

  it("meets every connecting street at one height", () => {
    const roadsById = new Map(world.project.roads.map((road) => [road.id, road]));
    const chainIds = new Set<string>(CIRCUNVALAR_CORRIDOR_CHAIN);
    const touching = world.junctions.filter((j) => j.members.some((m) => chainIds.has(m.roadId)));
    expect(touching.length).toBeGreaterThan(20);
    for (const junction of touching) {
      expect(junctionSpread(junction, roadsById, world.streets, world.levelled).spread, junction.id).toBeLessThanOrEqual(0.05);
    }
  });

  it("draws one pavement where Calle 6 north and south join across the avenue (jct_osm_881234221)", () => {
    // The seam between the two Calle 6 ways used to stay unclipped over the avenue, 0.24 m above it.
    const ys = surface.heightsAt(1159.76, 855.3);
    expect(ys).toHaveLength(1);
    expect(ys[0]).toBeCloseTo(world.streets.profileHeightAt("road_osm_375279947", 1159.76, 855.3)!, 2);
  });

  it("keeps the existing pavement at the already covered width change outside the corridor", () => {
    const roadId = "road_osm_78604349";
    const junction = world.junctions.find(({ id }) => id === "jct_osm_899431115")!;
    const member = junction.members.find((entry) => entry.roadId === roadId)!;
    const road = world.project.roads.find(({ id }) => id === roadId)!;
    const { x, z } = road.nodes.find(({ id }) => id === member.nodeId)!.position;
    expect(world.streets.seams?.filter(({ roadId: owner, corners: [center] }) =>
      owner === roadId && center.x === x && center.z === z)).toEqual([]);
  });

  it("bounds the grade of its graded connecting streets", () => {
    for (const { roadId } of CIRCUNVALAR_CORRIDOR_CONNECTIONS) {
      const profile = world.streets.profiles.get(roadId)!;
      const ys = Array.from(profile.heights);
      for (let i = 1; i < ys.length; i++) {
        const run = profile.stations[i] - profile.stations[i - 1];
        if (run > 1 && !Number.isNaN(ys[i]) && !Number.isNaN(ys[i - 1])) expect(Math.abs(ys[i] - ys[i - 1]) / run, `${roadId} sample ${i}`).toBeLessThanOrEqual(0.155);
      }
    }
  });

  it("brings the east access of Parque Arboleda to the mall floor instead of its wall", () => {
    const heights = Array.from(world.streets.profiles.get(PARQUE_ARBOLEDA_EAST_ACCESS)!.heights);
    const mall = world.project.buildings.find((b) => b.id === "bld_osm_w131705685")!;
    expect(heights.at(-1)).toBeCloseTo(buildingBase(mall, world.groundAt).floorY, 1);
    for (let i = 1; i < heights.length; i++) expect(Math.abs(heights[i] - heights[i - 1]) / 5).toBeLessThanOrEqual(0.12);
    const calle5 = world.levelled.profileOf(world.project.roads.find((r) => r.id === "road_osm_286339311")!)!;
    const steepest = Math.max(...calle5.heights.slice(1).map((y, i) => Math.abs(y - calle5.heights[i]) / 5));
    expect(steepest).toBeLessThanOrEqual(0.215);
  });

  it("leaves every other graded street on its own profile", () => {
    const corridor = new Set(CIRCUNVALAR_CORRIDOR_GRADED_STREETS.map(({ roadId }) => roadId));
    const without = loadCorridorWorld(GRADED_STREETS.filter(({ roadId }) => !corridor.has(roadId)));
    let compared = 0;
    for (const { roadId } of GRADED_STREETS) {
      if (corridor.has(roadId)) continue;
      const before = without.streets.profiles.get(roadId), after = world.streets.profiles.get(roadId);
      if (!before || !after) continue;
      expect(Array.from(after.heights), roadId).toEqual(Array.from(before.heights));
      compared++;
    }
    expect(compared).toBeGreaterThan(20);
  }, 120_000);
});
