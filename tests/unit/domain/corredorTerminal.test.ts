import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { CAR_BODY, moveBody } from "../../../src/domain/collision/body";
import { buildCollisionWorld } from "../../../src/domain/collision/collisionWorld";
import { loadStructureColliders, structureObstacles } from "../../../src/domain/collision/structureColliders";
import { updateBuilding } from "../../../src/domain/commands/buildings";
import { worldFootprint } from "../../../src/domain/geometry/footprint";
import type { Building, Vec2 } from "../../../src/domain/types";
import colliders from "../../../src/domain/world/corredorTerminalColliders.json";
import {
  apronSolids, CORREDOR_BUILDING_SPECS, CORREDOR_LANDMARKS, CORREDOR_TERMINAL_ZONE, FORMER_LA14_ID, FORMER_LA14_SPEC,
  parkedBusetas, TERMINAL_ID,
} from "../../../src/domain/world/corredorTerminal";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { zoneBuildingSpec, ZONES } from "../../../src/domain/world/zones";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";
import { landmarkPlacement } from "../../../src/scene/geometry/cathedralModel";
import { facadeInput } from "../../../src/scene/geometry/facadeKit/detailedBuildings";
import { loadHeadlessWorld, type HeadlessWorld } from "../../../scripts/parque-el-lago/headless-ground";

const world: WorldData = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8"));
const project = worldToProject(world);
const byId = new Map(project.buildings.map((b) => [b.id, b]));

function inside(p: Vec2, ring: readonly Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}

function distanceToLine(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

/** Corners and edge midpoints of a solid. */
const samples = (points: readonly Vec2[]) =>
  points.flatMap((p, i) => {
    const q = points[(i + 1) % points.length];
    return [p, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }];
  });

function glbSize(path: string): { x: number; y: number; z: number } {
  const buffer = readFileSync(path);
  expect(buffer.toString("ascii", 0, 4)).toBe("glTF");
  const json = JSON.parse(buffer.toString("utf8", 20, 20 + buffer.readUInt32LE(12))) as {
    images?: unknown[];
    accessors: { min?: number[]; max?: number[] }[];
    meshes: { primitives: { attributes: { POSITION: number } }[] }[];
  };
  expect(json.images ?? []).toHaveLength(0);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const mesh of json.meshes) {
    for (const primitive of mesh.primitives) {
      const accessor = json.accessors[primitive.attributes.POSITION];
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], accessor.min![i]);
        max[i] = Math.max(max[i], accessor.max![i]);
      }
    }
  }
  return { x: max[0] - min[0], y: max[1] - min[1], z: max[2] - min[2] };
}

describe("Corredor Terminal: registration", () => {
  it("is a registered zone over existing dataset buildings that no other zone details", () => {
    expect(ZONES).toContain(CORREDOR_TERMINAL_ZONE);
    const ids = [...CORREDOR_BUILDING_SPECS.map((s) => s.id), ...CORREDOR_LANDMARKS.map((l) => l.buildingId)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(byId.has(id), id).toBe(true);
      const owners = ZONES.filter((z) => z.buildingSpecs.some((s) => s.id === id) || z.landmarks.some((l) => l.buildingId === id));
      expect(owners, id).toEqual([CORREDOR_TERMINAL_ZONE]);
    }
  });

  it("references each dataset height, so the surveyed height yields to the student's edit", () => {
    for (const spec of CORREDOR_BUILDING_SPECS) expect(spec.referenceHeight, spec.id).toBe(byId.get(spec.id)!.height);
  });

  it("states each landmark's reference box as the dataset building", () => {
    for (const landmark of CORREDOR_LANDMARKS) {
      const building = byId.get(landmark.buildingId)!;
      expect(landmark.model.referenceWidth).toBeCloseTo(building.width, 1);
      expect(landmark.model.referenceDepth).toBeCloseTo(building.depth, 1);
      expect(landmark.model.referenceHeight).toBe(building.height);
      expect(glbSize(`public/${landmark.modelUrl}`).y).toBeGreaterThan(3);
    }
  });

  it("draws the former La 14 as a closed volume: no shopfront, awning or model of an open store", () => {
    expect(zoneBuildingSpec(FORMER_LA14_ID)).toBe(FORMER_LA14_SPEC);
    expect(FORMER_LA14_SPEC.facade).toMatchObject({ kind: "modern", groundStyle: "solid", canopyDepthM: 0 });
    expect(CORREDOR_LANDMARKS.some((l) => l.buildingId === FORMER_LA14_ID)).toBe(false);
  });
});

describe("Corredor Terminal: editing and v3 persistence", () => {
  it("keeps a facade building editable: the new height is drawn and survives save and load", () => {
    const spec = CORREDOR_BUILDING_SPECS.find((s) => s.facade?.visualHeightM !== undefined && s.id !== FORMER_LA14_ID)!;
    const flat = () => 0;
    const before = byId.get(spec.id)!;
    expect(facadeInput(before, flat).height).toBe(spec.facade!.visualHeightM);

    const edited = updateBuilding(project, spec.id, { height: 17 });
    const saved = serializeProject(edited, "2026-12-03T00:00:00.000Z");
    const loaded = parseProject(saved);
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.project.schemaVersion).toBe(3);
    const building = loaded.project.buildings.find((b) => b.id === spec.id)!;
    expect(building.height).toBe(17);
    expect(facadeInput(building, flat).height).toBe(17);
  });
});

describe("Corredor Terminal: apron", () => {
  const solids = apronSolids();

  it("parks busetas, columns and the kiosk off every carriageway and outside every building", () => {
    const roads = project.roads.filter((r) => !r.bridge && r.type !== "peatonal");
    const near = project.buildings.filter((b) => Math.hypot(b.position.x - 150, b.position.z - 1390) < 200).map(worldFootprint);
    const problems: string[] = [];
    for (const solid of solids) {
      for (const p of samples(solid.points)) {
        for (const road of roads) {
          for (let i = 1; i < road.nodes.length; i++) {
            if (distanceToLine(p, road.nodes[i - 1].position, road.nodes[i].position) <= road.width / 2) {
              problems.push(`${solid.id} on ${road.id}`);
            }
          }
        }
        if (near.some((ring) => inside(p, ring))) problems.push(`${solid.id} inside a building`);
      }
    }
    expect([...new Set(problems)]).toEqual([]);
  });

  it("keeps parked busetas from overlapping one another", () => {
    const buses = parkedBusetas();
    expect(buses.length).toBeGreaterThan(12);
    for (let i = 0; i < buses.length; i++) {
      for (let j = i + 1; j < buses.length; j++) {
        const gap = Math.hypot(buses[i].position.x - buses[j].position.x, buses[i].position.z - buses[j].position.z);
        expect(gap, `${buses[i].id} / ${buses[j].id}`).toBeGreaterThan(2.6);
      }
    }
  });

  it("commits colliders for exactly those solids and for the current apron model", async () => {
    const [asset] = colliders.assets;
    expect(asset.polygons.map((p) => p.id)).toEqual(solids.map((s) => s.id));
    expect(asset.sha256).toBe(createHash("sha256").update(readFileSync(`public/${asset.glbPath}`)).digest("hex"));
    const loaded = (await loadStructureColliders("pereira-ampliada"))!;
    const apron = loaded.assets.find((a) => a.assetId === "terminal-apron")!;
    expect(structureObstacles(apron)).toHaveLength(solids.length);
    expect(loaded.assets.length).toBeGreaterThan(1);
  });
});

describe("Corredor Terminal: collisions", () => {
  it("stops a car at the apron kiosk and at the Terminal walls", async () => {
    const loaded = (await loadStructureColliders("pereira-ampliada"))!;
    const apron = loaded.assets.find((a) => a.assetId === "terminal-apron")!;
    const kiosk = apron.polygons!.find((p) => p.id.includes("kiosk"))!;
    const terminal = byId.get(TERMINAL_ID)!;
    const y = kiosk.yMin + 0.5;
    const solids = buildCollisionWorld({
      buildings: [terminal], roads: [], decks: new Map<string, number>(), groundAt: () => y,
      structures: { ...loaded, assets: [apron] },
    });

    const west = Math.min(...kiosk.points.map((p) => p.x));
    const z = kiosk.points.reduce((sum, p) => sum + p.z, 0) / kiosk.points.length;
    const atKiosk = moveBody(solids, CAR_BODY, { x: west - 6, z, y, heading: Math.PI / 2 }, 12, 0, 1);
    expect(atKiosk.contacts.some((c) => c.obstacleId === kiosk.id)).toBe(true);
    expect(atKiosk.state.x).toBeLessThan(west);

    const footprint = worldFootprint(terminal);
    const start = { x: Math.min(...footprint.map((p) => p.x)) - 6, z: terminal.position.z };
    const atTerminal = moveBody(solids, CAR_BODY, { ...start, y, heading: Math.PI / 2 }, 130, 0, 1);
    expect(atTerminal.contacts.some((c) => c.obstacleId === `building:${TERMINAL_ID}#0`)).toBe(true);
    expect(atTerminal.state.x).toBeLessThan(terminal.position.x);
  });
});

describe("Corredor Terminal: ground", () => {
  let ground: HeadlessWorld;
  beforeAll(() => {
    ground = loadHeadlessWorld();
  }, 120_000);

  it("seats the Terminal model so no part of its footprint floats above the terrain", () => {
    const landmark = CORREDOR_LANDMARKS.find((l) => l.buildingId === TERMINAL_ID)!;
    const building: Building = ground.project.buildings.find((b) => b.id === TERMINAL_ID)!;
    const placement = landmarkPlacement(building, landmark.model, glbSize(`public/${landmark.modelUrl}`));
    const base = Math.min(
      ground.groundAt(placement.centre.x, placement.centre.z),
      ground.groundAt(placement.entrance.x, placement.entrance.z),
    );
    for (const p of worldFootprint(building)) expect(ground.groundAt(p.x, p.z)).toBeGreaterThan(base - 0.8);
  });
});
