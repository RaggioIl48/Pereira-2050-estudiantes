import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import data from "../../../src/domain/world/parqueElLago.data.json";
import design from "../../../src/domain/world/parqueElLago.design.json";
import {
  CAUSEWAY, isInsideParqueElLago, isInWater, isOnParkPavement, LAKE, nozzlePositions, PARQUE_EL_LAGO_ANCHOR,
  PARQUE_EL_LAGO_BOUNDS, PARQUE_EL_LAGO_FACADES, PARQUE_EL_LAGO_GLB, PARQUE_EL_LAGO_LANDMARKS,
  PARQUE_EL_LAGO_ZONE, parkFurniture, parkTrees, treeVariant,
} from "../../../src/domain/world/parqueElLago";
import { ZONES, resolveZones, zoneDetailLevel, zoneDetailTile } from "../../../src/domain/world/zones";
import { toBuilding, type WorldData } from "../../../src/domain/world/worldToProject";
import { loadHeadlessWorld, type HeadlessWorld } from "../../../scripts/parque-el-lago/headless-ground";
import type { Building } from "../../../src/domain/types";
import { groupByChunk } from "../../../src/domain/geometry/chunks";
import { buildDetailedGeometry, buildingNeighbour, DETAIL_CHUNK_M } from "../../../src/scene/geometry/facadeKit/detailedBuildings";

const world: WorldData = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8"));
const buildingById = new Map(world.buildings.map((b) => [b.id, toBuilding(b)]));
const rawById = new Map(world.buildings.map((b) => [b.id, b]));
const centroid = (ring: { x: number; z: number }[]) => ({
  x: ring.reduce((s, p) => s + p.x, 0) / ring.length,
  z: ring.reduce((s, p) => s + p.z, 0) / ring.length,
});
const OUT = "public/models/zones/parque-el-lago/";

interface GlbInfo { json: { materials?: { name: string }[]; images?: unknown[]; buffers?: { uri?: string }[]; extensionsRequired?: string[]; accessors: { min?: number[]; max?: number[]; count: number }[]; meshes: { primitives: { attributes: { POSITION: number }; indices?: number }[] }[] } }
function readGlb(path: string): GlbInfo & { size: [number, number, number]; min: number[]; max: number[]; triangles: number } {
  const buffer = readFileSync(path);
  expect(buffer.toString("ascii", 0, 4)).toBe("glTF");
  const jsonLength = buffer.readUInt32LE(12);
  const json = JSON.parse(buffer.toString("utf8", 20, 20 + jsonLength)) as GlbInfo["json"];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  for (const mesh of json.meshes) {
    for (const primitive of mesh.primitives) {
      const position = json.accessors[primitive.attributes.POSITION];
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], position.min![i]);
        max[i] = Math.max(max[i], position.max![i]);
      }
      triangles += (primitive.indices === undefined ? position.count : json.accessors[primitive.indices].count) / 3;
    }
  }
  return { json, min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]], triangles };
}

describe("Parque El Lago: open data", () => {
  it("anchors the sector at the centre of the traced water basin", () => {
    const rings = data.lakeBasin.rings;
    const lake = centroid(rings.flat());
    expect(Math.hypot(lake.x - PARQUE_EL_LAGO_ANCHOR.x, lake.z - PARQUE_EL_LAGO_ANCHOR.z)).toBeLessThan(0.6);
    expect(design.anchor.x).toBe(PARQUE_EL_LAGO_ANCHOR.x);
  });

  it("keeps the park, its lake and its landmarks inside the sector bounds", () => {
    for (const p of [...data.park.outer[0], ...data.lakeBasin.rings.flat()]) expect(isInsideParqueElLago(p)).toBe(true);
    expect(isInsideParqueElLago({ x: PARQUE_EL_LAGO_BOUNDS.maxX + 5, z: -50 })).toBe(false);
    for (const { buildingId } of PARQUE_EL_LAGO_LANDMARKS) expect(isInsideParqueElLago(buildingById.get(buildingId)!.position)).toBe(true);
  });

  it("marks every estimated design value with its basis", () => {
    for (const key of ["anchor", "lake", "causeway", "hub"] as const) expect(design[key].basis).toBeTruthy();
  });
});

describe("Parque El Lago: registration", () => {
  it("is a registered zone with one landmark per replaced dataset building", () => {
    expect(ZONES).toContain(PARQUE_EL_LAGO_ZONE);
    expect(new Set(PARQUE_EL_LAGO_LANDMARKS.map((l) => l.buildingId)).size).toBe(PARQUE_EL_LAGO_LANDMARKS.length);
    for (const l of PARQUE_EL_LAGO_LANDMARKS) expect(buildingById.has(l.buildingId)).toBe(true);
  });

  it("states each landmark's reference box exactly as the dataset building (so the GLB keeps its authored size)", () => {
    for (const l of PARQUE_EL_LAGO_LANDMARKS) {
      const building = buildingById.get(l.buildingId)!;
      expect(l.model.referenceWidth).toBeCloseTo(building.width, 1);
      expect(l.model.referenceDepth).toBeCloseTo(building.depth, 1);
      expect(l.model.referenceHeight).toBe(building.height);
      expect(existsSync(`public/${l.modelUrl}`)).toBe(true);
    }
  });

  it("gives facade specs only to dataset buildings, never to a landmark", () => {
    const landmarks = new Set(PARQUE_EL_LAGO_LANDMARKS.map((l) => l.buildingId));
    const seen = new Set<string>();
    for (const spec of PARQUE_EL_LAGO_FACADES) {
      expect(rawById.has(spec.id)).toBe(true);
      expect(landmarks.has(spec.id)).toBe(false);
      expect(seen.has(spec.id)).toBe(false);
      seen.add(spec.id);
    }
  });

  it("gives facade detail to a spec'd building but none to a landmark that a model replaces", () => {
    const zones = resolveZones(ZONES, []);
    const spec = PARQUE_EL_LAGO_FACADES[0];
    expect(zoneDetailLevel(buildingById.get(spec.id)!, zones)).toBe(2);
    const church = buildingById.get(PARQUE_EL_LAGO_LANDMARKS[0].buildingId)!;
    expect(zoneDetailLevel(church, zones, new Set([church.id]))).toBe(0);
  });

  it("draws every building it details as one merged facade tile instead of the 80 m grid", () => {
    expect(PARQUE_EL_LAGO_ZONE.mergeDetailTile).toBe(true);
    const park = resolveZones([PARQUE_EL_LAGO_ZONE], []);
    const detailed = [...buildingById.values()].filter((b) => zoneDetailLevel(b, park) > 0);
    expect(detailed.length).toBeGreaterThan(PARQUE_EL_LAGO_FACADES.length);
    for (const b of detailed) expect(zoneDetailTile(b, park)).toBe(`zone:${PARQUE_EL_LAGO_ZONE.id}`);
    // Every registered zone together: no other zone claims the park's spec'd facades first.
    const all = resolveZones(ZONES, []);
    for (const spec of PARQUE_EL_LAGO_FACADES) expect(zoneDetailTile(buildingById.get(spec.id)!, all)).toBe(`zone:${PARQUE_EL_LAGO_ZONE.id}`);
  });

  it("leaves the grid tiles to buildings outside the park and to zones that do not merge", () => {
    const park = resolveZones([PARQUE_EL_LAGO_ZONE], []);
    const far = [...buildingById.values()].find((b) => Math.hypot(b.position.x - PARQUE_EL_LAGO_ANCHOR.x, b.position.z - PARQUE_EL_LAGO_ANCHOR.z) > 400)!;
    expect(zoneDetailTile(far, park)).toBeUndefined();
    const plaza = resolveZones([{ ...PARQUE_EL_LAGO_ZONE, mergeDetailTile: undefined }], []);
    expect(zoneDetailTile(buildingById.get(PARQUE_EL_LAGO_FACADES[0].id)!, plaza)).toBeUndefined();
  });
});

describe("Parque El Lago: vegetation and furniture", () => {
  it("maps the botanical inventory onto the library species", () => {
    expect(treeVariant("Palma de cera")).toBe("palm");
    expect(treeVariant("Guayacán rosado")).toBe("guayacan-rosado");
    expect(treeVariant("Guayacán amarillo")).toBe("guayacan-amarillo");
    expect(treeVariant("Chiminango")).toBe("canopy");
    expect(treeVariant(undefined)).toBe("canopy");
  });

  it("plants only inventory trees inside the sector, none of them in the water", () => {
    const trees = parkTrees();
    expect(trees.length).toBeGreaterThan(30);
    for (const t of trees) {
      expect(isInsideParqueElLago(t)).toBe(true);
      expect(isInWater(t)).toBe(false);
    }
    // Four inventory palms are mapped inside the basin polygons; they are dropped rather than floated.
    const dropped = data.trees.filter((tree) => isInWater(tree));
    expect(dropped.length).toBeGreaterThan(0);
    expect(trees.some((tree) => dropped.some((d) => d.id === tree.id))).toBe(false);
  });

  it("places benches, lamps and bins on the pavement, clear of the causeway", () => {
    const { benches, lamps, bins } = parkFurniture();
    expect(benches.length).toBeGreaterThan(6);
    expect(lamps.length).toBeGreaterThan(6);
    const axis = (CAUSEWAY.angleDeg * Math.PI) / 180;
    for (const p of [...benches, ...lamps, ...bins]) expect(isOnParkPavement(p)).toBe(true);
    for (const p of [...benches, ...lamps]) {
      const dx = p.x - PARQUE_EL_LAGO_ANCHOR.x;
      const dz = p.z - PARQUE_EL_LAGO_ANCHOR.z;
      const across = Math.abs(-Math.sin(axis) * dx + Math.cos(axis) * dz);
      const along = Math.abs(Math.cos(axis) * dx + Math.sin(axis) * dz);
      expect(across > CAUSEWAY.widthM / 2 + 1 || along < 10).toBe(true);
    }
  });

  it("keeps the jet stumps inside the lake and off the causeway", () => {
    const axis = (CAUSEWAY.angleDeg * Math.PI) / 180;
    for (const p of nozzlePositions()) {
      const dx = p.x - PARQUE_EL_LAGO_ANCHOR.x;
      const dz = p.z - PARQUE_EL_LAGO_ANCHOR.z;
      expect(Math.hypot(dx, dz)).toBeLessThan(LAKE.radiusM);
      expect(Math.abs(-Math.sin(axis) * dx + Math.cos(axis) * dz)).toBeGreaterThan(CAUSEWAY.widthM / 2);
    }
  });
});

describe("Parque El Lago: ground", () => {
  let ground: HeadlessWorld;
  beforeAll(() => {
    ground = loadHeadlessWorld();
  }, 120_000);

  it("stands on a flat terrace: one anchor height serves the whole park slab", () => {
    const base = ground.groundAt(PARQUE_EL_LAGO_ANCHOR.x, PARQUE_EL_LAGO_ANCHOR.z);
    for (const p of data.park.outer[0]) expect(Math.abs(ground.groundAt(p.x, p.z) - base)).toBeLessThan(0.35);
  }, 120_000);

  it("has no tree or furniture hanging above the ground it is placed on", () => {
    const base = ground.groundAt(PARQUE_EL_LAGO_ANCHOR.x, PARQUE_EL_LAGO_ANCHOR.z);
    const { benches, lamps, bins } = parkFurniture();
    for (const p of [...parkTrees().filter((t) => isOnParkPavement(t)), ...benches, ...lamps, ...bins]) {
      expect(Math.abs(ground.groundAt(p.x, p.z) - base)).toBeLessThan(0.4);
    }
  }, 120_000);

  it("keeps the water sheet over the terrain but under the paving, inside a low coping", () => {
    // The terrain under the lake is flat at the anchor height, so a 3 cm sheet never dips under it.
    const base = ground.groundAt(PARQUE_EL_LAGO_ANCHOR.x, PARQUE_EL_LAGO_ANCHOR.z);
    for (let a = 0; a < 2 * Math.PI; a += Math.PI / 12) {
      for (const r of [0, LAKE.radiusM / 2, LAKE.radiusM]) {
        expect(Math.abs(ground.groundAt(PARQUE_EL_LAGO_ANCHOR.x + r * Math.cos(a), PARQUE_EL_LAGO_ANCHOR.z + r * Math.sin(a)) - base)).toBeLessThan(0.005);
      }
    }
    expect(LAKE.waterSurfaceM).toBeGreaterThan(0);
    expect(LAKE.waterSurfaceM).toBeLessThan(design.slab.topM);
    expect(LAKE.basinFloorM).toBeLessThan(LAKE.waterSurfaceM);
    expect(LAKE.copingHeightM).toBeGreaterThan(LAKE.waterSurfaceM);
    expect(LAKE.copingHeightM - LAKE.waterSurfaceM).toBeLessThanOrEqual(0.4);
    expect(LAKE.stumpTopM).toBeLessThan(LAKE.copingHeightM);
  }, 120_000);

  it("merges the park's detailed facades into one tile with far fewer material groups (draw calls) than the grid", () => {
    const zones = resolveZones([PARQUE_EL_LAGO_ZONE], []);
    const landmarks = new Set(PARQUE_EL_LAGO_LANDMARKS.map((l) => l.buildingId));
    const levelOf = (b: Building) => zoneDetailLevel(b, zones, landmarks);
    const detailed = ground.project.buildings.filter((b) => levelOf(b) > 0);
    const near = ground.project.buildings.filter((b) => Math.hypot(b.position.x - PARQUE_EL_LAGO_ANCHOR.x, b.position.z - PARQUE_EL_LAGO_ANCHOR.z) < 250).map(buildingNeighbour);
    const groups = (tiles: Map<string, Building[]>) =>
      [...tiles.values()].reduce((n, tile) => n + buildDetailedGeometry(tile, ground.groundAt, near, levelOf).materials.length, 0);
    const grid = groupByChunk(detailed, DETAIL_CHUNK_M);
    const merged = groupByChunk(detailed, DETAIL_CHUNK_M, (b) => zoneDetailTile(b, zones));
    expect(merged.size).toBe(1);
    expect(grid.size).toBeGreaterThan(5);
    const start = performance.now();
    const mergedGroups = groups(merged);
    const rebuildMs = performance.now() - start;
    expect(mergedGroups).toBeLessThanOrEqual(16);
    expect(groups(grid)).toBeGreaterThan(4 * mergedGroups);
    // An edit inside the sector rebuilds the whole merged tile; it must stay an interactive cost.
    expect(rebuildMs).toBeLessThan(1500);
  }, 120_000);
});

describe("Parque El Lago: GLB assets", () => {
  it("exports the park as imageless Core glTF anchored at the lake centre", () => {
    const glb = readGlb(`public/${PARQUE_EL_LAGO_GLB}`);
    expect(glb.json.images ?? []).toHaveLength(0);
    expect(glb.json.extensionsRequired ?? []).toHaveLength(0);
    for (const buffer of glb.json.buffers ?? []) expect(buffer.uri).toBeUndefined();
    for (const material of glb.json.materials ?? []) expect(material.name).toMatch(/^[A-Za-z]+_[0-9a-fA-F]{6}$/);
    // Plaza level is y = 0 (the slab top is 0.04 m); the coping and hedge are the tallest parts.
    expect(glb.min[1]).toBeGreaterThan(-0.5);
    expect(glb.max[1]).toBeLessThan(6);
    // The slab spans the OSM park outline around the anchor.
    const xs = data.park.outer[0].map((p) => p.x - PARQUE_EL_LAGO_ANCHOR.x);
    expect(glb.min[0]).toBeCloseTo(Math.min(...xs), 0);
    expect(glb.max[0]).toBeCloseTo(Math.max(...xs), 0);
  });

  it("builds the lake sheet at the design water level, below the coping and the stump tops", () => {
    const { json } = readGlb(`public/${PARQUE_EL_LAGO_GLB}`);
    const primitives = json.meshes.flatMap((m) => m.primitives as { attributes: { POSITION: number }; material: number }[]);
    const lowest = (name: string) => Math.min(...primitives
      .filter((p) => json.materials![p.material].name === name)
      .map((p) => json.accessors[p.attributes.POSITION].min![1]));
    expect(lowest("Paint_9ca67c")).toBeCloseTo(LAKE.waterSurfaceM, 3);
    const stumps = primitives.find((p) => json.materials![p.material].name === "Concrete_c2bdb2")!;
    expect(stumps).toBeDefined();
  });

  it("builds every landmark to the exact box of its dataset footprint, centred, on y = 0", () => {
    for (const l of PARQUE_EL_LAGO_LANDMARKS) {
      const glb = readGlb(`public/${l.modelUrl}`);
      expect(glb.json.images ?? []).toHaveLength(0);
      expect(glb.size[0]).toBeCloseTo(l.model.referenceWidth, 1);
      expect(glb.size[2]).toBeCloseTo(l.model.referenceDepth, 1);
      expect(glb.min[1]).toBeCloseTo(0, 2);
      expect((glb.min[0] + glb.max[0]) / 2).toBeCloseTo(0, 1);
      expect((glb.min[2] + glb.max[2]) / 2).toBeCloseTo(0, 1);
      expect(glb.triangles).toBeLessThan(5000);
    }
  });

  it("keeps the manifest in step with the files on disk", () => {
    const manifest = JSON.parse(readFileSync(`${OUT}manifest.json`, "utf8")) as { assets: { id: string; glbPath: string; triangleCount: number }[]; zoneId: string };
    expect(manifest.zoneId).toBe(PARQUE_EL_LAGO_ZONE.id);
    expect(manifest.assets.map((a) => a.id)).toContain("parque-el-lago");
    for (const asset of manifest.assets) {
      const glb = readGlb(`public/${asset.glbPath}`);
      expect(glb.triangles).toBe(asset.triangleCount);
    }
    for (const l of PARQUE_EL_LAGO_LANDMARKS) expect(manifest.assets.some((a) => l.modelUrl.endsWith(`${a.id}.glb`))).toBe(true);
  });
});
