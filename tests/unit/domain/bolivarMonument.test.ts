// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Area, UrbanProject } from "../../../src/domain/types";
import { deleteBuilding } from "../../../src/domain/commands/buildings";
import { BOLIVAR_MONUMENT_SPEC, isBolivarMonument, polygonCentroid } from "../../../src/domain/world/plazaBolivar";
import { ensureBolivarMonument } from "../../../src/domain/world/places";
import { BOLIVAR_MODEL, BOLIVAR_MODEL_URL, resolveZones, ZONES, zoneDetailLevel } from "../../../src/domain/world/zones";
import { landmarkPlacement } from "../../../src/scene/geometry/cathedralModel";
import { useProjectStore } from "../../../src/state/projectStore";
import { defaultProject } from "../../../src/seed/defaultProject";

const plaza: Area = {
  id: "area_osm_r6038748",
  type: "plaza",
  label: "Plaza de Bolivar",
  polygon: [{ x: -40, z: -30 }, { x: 40, z: -30 }, { x: 40, z: 34 }, { x: -40, z: 34 }],
};
const withPlaza: UrbanProject = { ...defaultProject, areas: [...defaultProject.areas, plaza] };
const monumentOf = (project: UrbanProject) => project.buildings.find((b) => b.id === BOLIVAR_MONUMENT_SPEC.id);

describe("Bolívar Desnudo as an editable building", () => {
  it("adds the monument once, centred on the plaza, with the pedestal footprint and orientation", () => {
    const project = ensureBolivarMonument(withPlaza);
    const monument = monumentOf(project)!;
    const centre = polygonCentroid(plaza.polygon);
    expect(monument.position.x).toBeCloseTo(centre.x, 9);
    expect(monument.position.z).toBeCloseTo(centre.z, 9);
    expect(monument.rotationDeg).toBe(BOLIVAR_MONUMENT_SPEC.rotationDeg);
    // The integrated Gemini model's own size (7.61 x 4.61 x 7.315 m), so the inspector matches what is drawn.
    expect([monument.width, monument.depth, monument.height]).toEqual([7.6, 4.6, 7.3]);
    expect(monument.label).toBe("Bolívar Desnudo");
    expect(project.buildings).toHaveLength(withPlaza.buildings.length + 1);
  });

  it("keeps a moved monument and returns the same project when it is already there", () => {
    const placed = ensureBolivarMonument(withPlaza);
    const moved = {
      ...placed,
      buildings: placed.buildings.map((b) => (b.id === BOLIVAR_MONUMENT_SPEC.id ? { ...b, position: { x: 12, z: -7 }, rotationDeg: 90 } : b)),
    };
    expect(ensureBolivarMonument(moved)).toBe(moved);
  });

  it("upgrades a saved monument that still has the earlier default size, keeping where it stands", () => {
    const placed = ensureBolivarMonument(withPlaza);
    const legacy = {
      ...placed,
      buildings: placed.buildings.map((b) => (b.id === BOLIVAR_MONUMENT_SPEC.id
        ? { ...b, position: { x: 12, z: -7 }, rotationDeg: 90, width: 9.6, depth: 4.8, height: 8.6 }
        : b)),
    };
    const upgraded = monumentOf(ensureBolivarMonument(legacy))!;
    expect([upgraded.width, upgraded.depth, upgraded.height])
      .toEqual([BOLIVAR_MONUMENT_SPEC.width, BOLIVAR_MONUMENT_SPEC.depth, BOLIVAR_MONUMENT_SPEC.height]);
    expect(upgraded.position).toEqual({ x: 12, z: -7 });
    expect(upgraded.rotationDeg).toBe(90);
    expect(ensureBolivarMonument(legacy).buildings).toHaveLength(legacy.buildings.length);
  });

  it("keeps a monument the user resized, even if one side matches the earlier default", () => {
    const placed = ensureBolivarMonument(withPlaza);
    const resized = {
      ...placed,
      buildings: placed.buildings.map((b) => (b.id === BOLIVAR_MONUMENT_SPEC.id ? { ...b, width: 9.6, depth: 4.8, height: 12 } : b)),
    };
    expect(ensureBolivarMonument(resized)).toBe(resized);
  });

  it("leaves projects without the plaza untouched", () => {
    expect(ensureBolivarMonument(defaultProject)).toBe(defaultProject);
  });

  it("adds the monument to saves and imports that predate it", () => {
    useProjectStore.getState().setProject(withPlaza);
    expect(monumentOf(useProjectStore.getState().project)).toBeDefined();
    useProjectStore.getState().resetToDefault();
  });
});

describe("Bolívar Desnudo landmark model", () => {
  it("is described against the pedestal footprint, with its long side along the building's width", () => {
    expect([BOLIVAR_MODEL.referenceWidth, BOLIVAR_MODEL.referenceDepth, BOLIVAR_MODEL.referenceHeight])
      .toEqual([BOLIVAR_MONUMENT_SPEC.width, BOLIVAR_MONUMENT_SPEC.depth, BOLIVAR_MONUMENT_SPEC.height]);
    expect(BOLIVAR_MODEL.swapFootprintAxes).toBe(true);
    expect(BOLIVAR_MODEL.rotationDeg).toBe(0);
  });

  it("scales its length with the building's width and its thickness with the depth", () => {
    const monument = monumentOf(ensureBolivarMonument(withPlaza))!;
    const native = { x: 7.61, y: 7.315, z: 4.61 };
    const longer = landmarkPlacement({ ...monument, width: monument.width * 2 }, BOLIVAR_MODEL, native).size;
    expect(longer[0]).toBeCloseTo(15.22, 9);
    expect(longer[1]).toBeCloseTo(7.315, 9);
    expect(longer[2]).toBeCloseTo(4.61, 9);
    const thicker = landmarkPlacement({ ...monument, depth: monument.depth * 2 }, BOLIVAR_MODEL, native).size;
    expect(thicker[0]).toBeCloseTo(7.61, 9);
    expect(thicker[2]).toBeCloseTo(9.22, 9);
  });

  it("keeps the cathedral convention for models that do not swap axes", () => {
    const monument = monumentOf(ensureBolivarMonument(withPlaza))!;
    const native = { x: 10, y: 5, z: 20 };
    const size = landmarkPlacement({ ...monument, width: 40, depth: 10 }, { ...BOLIVAR_MODEL, swapFootprintAxes: undefined }, native).size;
    expect(size[0]).toBeCloseTo(10 * (10 / BOLIVAR_MONUMENT_SPEC.depth), 9);
    expect(size[2]).toBeCloseTo(20 * (40 / BOLIVAR_MONUMENT_SPEC.width), 9);
  });

  it("cannot be demolished, because it would come back on every load", () => {
    const placed = ensureBolivarMonument(withPlaza);
    expect(deleteBuilding(placed, BOLIVAR_MONUMENT_SPEC.id)).toBe(placed);
    expect(deleteBuilding(placed, "no-such-building")).toBe(placed);
  });

  it("never gets the kit facades or the extruded block", () => {
    const monument = monumentOf(ensureBolivarMonument(withPlaza))!;
    const zones = resolveZones(ZONES, [plaza]);
    expect(zoneDetailLevel(monument, zones)).toBe(0);
    expect(isBolivarMonument(monument)).toBe(true);
    expect(isBolivarMonument({ ...monument, id: "other" })).toBe(false);
  });

  it("keeps its own size by default and follows moves, turns and resizes of the building", () => {
    const monument = monumentOf(ensureBolivarMonument(withPlaza))!;
    const native = { x: 7.61, y: 7.315, z: 4.61 };
    const placed = landmarkPlacement(monument, BOLIVAR_MODEL, native);
    expect(placed.size).toEqual([7.61, 7.315, 4.61]);
    expect(placed.rotationRad).toBeCloseTo((173 * Math.PI) / 180, 12);
    expect(placed.centre.x).toBeCloseTo(monument.position.x, 9);

    const edited = { ...monument, position: { x: 5, z: 6 }, rotationDeg: 90, height: monument.height * 2 };
    const after = landmarkPlacement(edited, BOLIVAR_MODEL, native);
    expect(after.centre).toEqual({ x: 5, z: 6 });
    expect(after.rotationRad).toBeCloseTo(Math.PI / 2, 12);
    expect(after.size[1]).toBeCloseTo(14.63, 9);
  });

  it("ships a GLB within the landmark budget, without images, with library surfaces", () => {
    const bytes = readFileSync(new URL(`../../../public/${BOLIVAR_MODEL_URL}`, import.meta.url));
    const length = bytes.readUInt32LE(12);
    const json = JSON.parse(bytes.subarray(20, 20 + length).toString("utf8")) as {
      meshes: { primitives: { indices: number }[] }[];
      accessors: { count: number }[];
      materials: { name: string }[];
      images?: unknown[];
      nodes: { extras?: { buildingId?: string } }[];
    };
    const triangles = json.meshes.flatMap((m) => m.primitives).reduce((s, p) => s + json.accessors[p.indices].count / 3, 0);
    expect(triangles).toBeGreaterThan(8000);
    expect(triangles).toBeLessThanOrEqual(25000);
    expect(bytes.length).toBeLessThanOrEqual(2 * 1024 * 1024);
    expect(json.images ?? []).toHaveLength(0);
    for (const { name } of json.materials) expect(name).toMatch(/^(Bronze|Stone)_[0-9a-f]{6}$/);
    expect(json.nodes.some((n) => n.extras?.buildingId === BOLIVAR_MONUMENT_SPEC.id)).toBe(true);
  });
});
