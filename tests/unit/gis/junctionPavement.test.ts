import { readFile } from "node:fs/promises";
import { beforeAll, expect, it, vi } from "vitest";
import { approachHeights, buildRoadSurface } from "../../../src/domain/geometry/roadSurface";
import { computeBridgeDecks } from "../../../src/domain/geometry/bridges";
import { buildRoadMesh, type RoadMeshArrays } from "../../../src/domain/geometry/roadMesh";
import { buildJunctionDetails } from "../../../src/domain/geometry/junctionDetails";
import {
  approachPoint,
  buildJunctionPavement,
} from "../../../src/domain/geometry/junctionPavement";
import { buildPilotStreetPlan, withClippedStreets } from "../../../src/domain/geometry/pilotStreetPlan";
import { CIRCUNVALAR_CORRIDOR_ROAD_IDS } from "../../../src/domain/world/circunvalarCorridor";
import { buildRoadGraph } from "../../../src/domain/graph/roadGraph";
import { loadWorld } from "../../../src/persistence/loadWorld";
import { demolishRoadById } from "../../../src/state/demolish";
import { useProjectStore } from "../../../src/state/projectStore";
import { useWorldStore } from "../../../src/state/worldStore";

const ids = ["jct_osm_881267263"];
// Calle 6 × Avenida Circunvalar: every arm is graded with the Circunvalar corridor (circunvalarCorridor.ts),
// so the crossing module leaves it out by design and the corridor clips its connecting streets instead.
const corridorJunction = "jct_osm_881234221";
let context: Awaited<ReturnType<typeof setup>>;

async function setup() {
  vi.stubGlobal(
    "fetch",
    async (path: string) => new Response(Uint8Array.from(await readFile("public" + path)))
  );
  try {
    const { project, terrain } = await loadWorld("/data/pereira-ampliada/");
    const junctions = project.junctions ?? [];
    useWorldStore.getState().setReady(terrain, project.roads, junctions);
    const { groundAt, streets } = useWorldStore.getState();
    const decks = computeBridgeDecks(
      project.roads,
      junctions,
      groundAt,
      approachHeights(project.roads, junctions, groundAt, streets)
    );
    const levelled = buildRoadSurface(project.roads, junctions, groundAt, decks, streets);
    return { project, junctions, groundAt, streets, decks, levelled };
  } finally {
    vi.unstubAllGlobals();
  }
}
beforeAll(async () => {
  context = await setup();
}, 60_000);

function hits(mesh: RoadMeshArrays, x: number, z: number) {
  const ys: number[] = [];
  for (const { kind, start, count } of mesh.materialGroups) {
    if (kind !== "pavement" && kind !== "pilotPavement" && kind !== "junctionPavement") continue;
    for (let i = start; i < start + count; i += 3) {
      const [a, b, c] = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]].map(
        (index) => index * 3
      );
      const p = mesh.positions;
      const bx = p[b] - p[a],
        bz = p[b + 2] - p[a + 2];
      const cx = p[c] - p[a],
        cz = p[c + 2] - p[a + 2];
      const determinant = bx * cz - bz * cx;
      if (Math.abs(determinant) < 1e-7) continue;
      const dx = x - p[a],
        dz = z - p[a + 2];
      const u = (dx * cz - dz * cx) / determinant,
        v = (bx * dz - bz * dx) / determinant;
      if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6)
        ys.push(p[a + 1] + u * (p[b + 1] - p[a + 1]) + v * (p[c + 1] - p[a + 1]));
    }
  }
  return ys;
}

type PlanPoint = [number, number];

function turn(a: PlanPoint, b: PlanPoint, c: PlanPoint) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function bandOverlap(positions: readonly number[]): number {
  const triangles: PlanPoint[][] = [];
  for (let i = 0; i < positions.length; i += 9) {
    const points: [PlanPoint, PlanPoint, PlanPoint] = [0, 3, 6].map(
      (offset) => [positions[i + offset], positions[i + offset + 2]] as PlanPoint
    ) as [PlanPoint, PlanPoint, PlanPoint];
    if (Math.abs(turn(...points)) > 1e-7)
      triangles.push(turn(...points) > 0 ? points : points.reverse());
  }
  let sum = 0;
  for (let i = 0; i < triangles.length; i++) {
    const a = triangles[i];
    for (let j = i + 1; j < triangles.length; j++) {
      const b = triangles[j];
      if (
        [0, 1].some(
          (axis) =>
            Math.max(...a.map((p) => p[axis])) <= Math.min(...b.map((p) => p[axis])) ||
            Math.max(...b.map((p) => p[axis])) <= Math.min(...a.map((p) => p[axis]))
        )
      )
        continue;
      let clipped = a;
      for (let k = 0; k < 3 && clipped.length; k++) {
        const edgeStart = b[k],
          edgeEnd = b[(k + 1) % 3];
        const output: PlanPoint[] = [];
        let previous = clipped.at(-1)!;
        for (const point of clipped) {
          const from = turn(edgeStart, edgeEnd, previous),
            to = turn(edgeStart, edgeEnd, point);
          if (from < 0 !== to < 0) {
            const fraction = from / (from - to);
            output.push([
              previous[0] + (point[0] - previous[0]) * fraction,
              previous[1] + (point[1] - previous[1]) * fraction,
            ]);
          }
          if (to >= 0) output.push(point);
          previous = point;
        }
        clipped = output;
      }
      sum +=
        Math.abs(
          clipped.slice(2).reduce((area, p, k) => area + turn(clipped[0], clipped[k + 1], p), 0)
        ) / 2;
    }
  }
  return sum;
}

it.each(ids)("joins the mapped legs at %s without duplicate or missing pavement", (id) => {
  const { project, junctions, groundAt, streets, decks, levelled } = context;
  const plan = buildJunctionPavement(project.roads, junctions, levelled);
  expect(plan.junctions.map((junction) => junction.id)).toEqual(ids);
  const junction = junctions.find((candidate) => candidate.id === id)!;
  const roads = project.roads.filter((road) =>
    junction.members.some((member) => member.roadId === road.id)
  );
  const first = junction.members[0];
  const { x, z } = roads
    .find((road) => road.id === first.roadId)!
    .nodes.find(({ id }) => id === first.nodeId)!.position;
  const baseline = buildRoadMesh(roads, decks, groundAt, false, streets ?? undefined, levelled);
  const updated = buildRoadMesh(
    roads,
    decks,
    groundAt,
    false,
    streets ?? undefined,
    levelled,
    undefined,
    plan
  );
  const crossing = plan.junctions.find((item) => item.id === id)!;
  const details = buildJunctionDetails({ ...plan, junctions: [crossing] }, groundAt, project.roads);
  const otherRoads = project.roads.filter(
    (road) =>
      !roads.includes(road) &&
      road.nodes.some(({ position }) => Math.hypot(x - position.x, z - position.z) < 30)
  );
  const others = buildRoadMesh(otherRoads, decks, groundAt, false, streets ?? undefined, levelled);
  const bands = Object.values(details.patches).map(({ positions }) => ({
    positions: new Float32Array(positions),
    colors: new Float32Array(),
    indices: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
    materialGroups: [{ kind: "pavement" as const, start: 0, count: positions.length / 3 }],
  }));
  let duplicates = 0,
    compared = 0,
    minClearance = Infinity,
    conflicts = 0;
  for (let dx = -16.19; dx < 16; dx += 0.31) {
    for (let dz = -16.07; dz < 16; dz += 0.33) {
      const point = [x + dx, z + dz] as const;
      const before = hits(baseline, ...point);
      const after = hits(updated, ...point);
      compared++;
      if (before.length > 1) duplicates++;
      expect(after.length).toBeLessThanOrEqual(1);
      if (before.length || Math.hypot(dx, dz) < 3)
        expect(after, `missing pavement at ${dx.toFixed(3)},${dz.toFixed(3)}`).toHaveLength(1);
      if (after.length) minClearance = Math.min(minClearance, after[0] - groundAt(...point));
      if (
        hits(others, ...point).length &&
        ((after.length && !before.length) || bands.some((band) => hits(band, ...point).length))
      )
        conflicts++;
    }
  }
  expect(duplicates).toBeGreaterThan(0);
  expect(minClearance).toBeGreaterThan(-0.04);
  expect(conflicts, "new asphalt or street edge over another mapped road").toBe(0);
  for (const { positions, uvs } of Object.values(details.patches)) {
    expect(positions.length).toBeGreaterThan(0);
    expect(uvs.length).toBe((positions.length * 2) / 3);
    expect(positions.every(Number.isFinite)).toBe(true);
  }
  const overlap = bandOverlap(Object.values(details.patches).flatMap(({ positions }) => positions));
  expect(overlap, "edge band overlap in square metres").toBeLessThan(1e-5);
  let maxAxisDelta = 0;
  for (const [index, arm] of crossing.arms.entries()) {
    const step = arm.atStart ? 1 : -1;
    const end = arm.atStart ? 0 : arm.profile.samples.length - 1;
    for (let i = end; i !== arm.cut; i += step) {
      const a = approachPoint(arm, i),
        b = approachPoint(arm, i + step);
      const ys = hits(updated, (a.x + b.x) / 2, (a.z + b.z) / 2);
      expect(ys.length).toBeGreaterThan(0);
      for (const y of ys) maxAxisDelta = Math.max(maxAxisDelta, Math.abs(y - (a.y + b.y) / 2));
    }
    const corner = crossing.corners[index];
    const high = corner[corner.length === 4 ? 1 : 0];
    const low = corner[corner.length === 4 ? 2 : 1];
    const dx = low.x - high.x,
      dz = low.z - high.z,
      length = Math.hypot(dx, dz);
    const sidewalk = [0.25, 0.4, 0.6, 0.8]
      .map((offset) => {
        const px = (high.x + low.x) / 2 + (dz * offset) / length;
        const pz = (high.z + low.z) / 2 - (dx * offset) / length;
        expect(hits(updated, px, pz)).toHaveLength(0);
        return details.heightAt(px, pz);
      })
      .find((height) => height !== undefined);
    expect(sidewalk).toBeGreaterThan((high.y + low.y) / 2);
    expect(sidewalk).toBeLessThan((high.y + low.y) / 2 + 0.15);
  }
  expect(maxAxisDelta).toBeLessThan(0.001);
  console.info(
    `[${id}] ${compared} probes / ${duplicates} baseline overlaps / zero new gaps or overlaps / ${minClearance.toFixed(3)} m min ground clearance`
  );
});

it("derives the crossing again after a student removes and restores a road", () => {
  const { project, groundAt, streets, decks, levelled, junctions } = context;
  const id = "road_osm_511373429";
  const plan = buildJunctionPavement(project.roads, junctions, levelled);
  useProjectStore.getState().setProject(project);
  expect(demolishRoadById(id)).toBe(true);
  const removed = useProjectStore.getState().project;
  const removedJunctions = removed.junctions ?? [];
  const removedSurface = buildRoadSurface(
    removed.roads,
    removedJunctions,
    groundAt,
    decks,
    streets
  );
  const after = buildJunctionPavement(removed.roads, removedJunctions, removedSurface);
  expect(after.trims.has(id)).toBe(false);
  expect(after.junctions.find((j) => j.id === ids[0])?.arms).toHaveLength(3);
  expect(buildRoadGraph(project).edges.some((edge) => edge.roadId === id)).toBe(true);
  expect(buildRoadGraph(removed).edges.some((edge) => edge.roadId === id)).toBe(false);
  useProjectStore.getState().undo();
  const restored = useProjectStore.getState().project;
  expect(buildJunctionPavement(restored.roads, restored.junctions ?? [], levelled)).toEqual(plan);
  expect(buildRoadGraph(restored).edges).toEqual(buildRoadGraph(project).edges);
});

it("leaves existing Fundadores–La Julia pavement and the viaduct unchanged", () => {
  const { project, junctions, groundAt, streets, decks, levelled } = context;
  const formerPilot = buildPilotStreetPlan(project.roads, junctions, streets ?? undefined)!;
  const junctionsPlan = buildJunctionPavement(project.roads, junctions, levelled);
  const roads = project.roads.filter(
    ({ bridge, id }) => bridge || formerPilot.roads.has(id) || formerPilot.approaches.has(id)
  );
  const before = buildRoadMesh(
    roads,
    decks,
    groundAt,
    true,
    streets ?? undefined,
    levelled,
    formerPilot
  );
  const after = buildRoadMesh(
    roads,
    decks,
    groundAt,
    true,
    streets ?? undefined,
    levelled,
    formerPilot,
    junctionsPlan
  );
  const faces = (mesh: RoadMeshArrays, kind: RoadMeshArrays["materialGroups"][number]["kind"]) => {
    const { start, count } = mesh.materialGroups.find((group) => group.kind === kind)!;
    return Array.from(mesh.indices.subarray(start, start + count));
  };
  expect(after.positions.every((value, i) => value === before.positions[i])).toBe(true);
  expect(after.positions.length).toBe(before.positions.length);
  for (const kind of ["pavement", "pilotPavement", "fascia", "parapet", "embankment"] as const) {
    expect(faces(after, kind)).toEqual(faces(before, kind));
  }
});

it(`keeps one pavement layer at ${corridorJunction} where the graded Circunvalar corridor clips Calle 6`, () => {
  const { project, junctions, groundAt, streets, decks, levelled } = context;
  expect(buildJunctionPavement(project.roads, junctions, levelled).junctions.map(({ id }) => id)).not.toContain(corridorJunction);
  const junction = junctions.find((candidate) => candidate.id === corridorJunction)!;
  const roads = project.roads.filter((road) => junction.members.some((member) => member.roadId === road.id));
  const pilot = withClippedStreets(
    buildPilotStreetPlan(project.roads, junctions, streets ?? undefined), project.roads, junctions,
    CIRCUNVALAR_CORRIDOR_ROAD_IDS, streets ?? undefined,
  );
  const first = junction.members[0];
  const { x, z } = roads.find((road) => road.id === first.roadId)!.nodes.find(({ id }) => id === first.nodeId)!.position;
  const baseline = buildRoadMesh(roads, decks, groundAt, false, streets ?? undefined, levelled);
  const clipped = buildRoadMesh(roads, decks, groundAt, false, streets ?? undefined, levelled, pilot);
  let duplicates = 0;
  for (let dx = -16.19; dx < 16; dx += 0.31) {
    for (let dz = -16.07; dz < 16; dz += 0.33) {
      const before = hits(baseline, x + dx, z + dz);
      const after = hits(clipped, x + dx, z + dz);
      if (before.length > 1) duplicates++;
      expect(after.length, `overlap at ${dx.toFixed(2)},${dz.toFixed(2)}`).toBeLessThanOrEqual(1);
      if (before.length) expect(after, `missing pavement at ${dx.toFixed(2)},${dz.toFixed(2)}`).toHaveLength(1);
    }
  }
  expect(duplicates).toBeGreaterThan(0);
});
