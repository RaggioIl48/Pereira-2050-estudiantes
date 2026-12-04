import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { plazaPlace } from "../../../src/domain/world/places";
import type { Building, Road, Vec2 } from "../../../src/domain/types";
import { worldToProject } from "../../../src/domain/world/worldToProject";
import { layoutZoneStreetLife } from "../../../src/domain/world/streetLife";
import {
  CIUDAD_VICTORIA_ZONE,
  PLAZA_BOLIVAR_ZONE,
  ZONES,
  resolveZones,
  zoneDetailLevel,
  zoneOwning,
  type ZoneSpec,
} from "../../../src/domain/world/zones";

const projectAt = (map: string) =>
  worldToProject(JSON.parse(readFileSync("public/data/" + map + "/world.json", "utf8")));
const pointZone = (id: string, x: number): ZoneSpec => ({
  ...PLAZA_BOLIVAR_ZONE,
  id,
  centre: { kind: "point", point: { x, z: 0 } },
  fullRadiusM: 24,
  liteRadiusM: 40,
  streetLife: { radiusM: 100, gridAngleDeg: 0, plazaPeople: 0, seed: id },
  landmarks: [],
  buildingSpecs: [],
});
const building: Building = {
  id: "building", type: "residencial", position: { x: 10, z: 0 },
  width: 6, depth: 8, height: 8, rotationDeg: 0,
};
const road: Road = {
  id: "r", type: "calle", width: 8, nodes: [
    { id: "r1", position: { x: -80, z: 0 } }, { id: "r2", position: { x: 120, z: 0 } },
  ],
};

describe("visual zones", () => {
  it("gives the two immediate viaduct approaches light facade detail", () => {
    const project = projectAt("pereira-ampliada");
    const zones = resolveZones(ZONES, project.areas);
    for (const id of ["bld_osm_w1122788037", "bld_osm_w1551459302"]) {
      const local = project.buildings.find((entry) => entry.id === id)!;
      expect(zoneDetailLevel(local, zones), id).toBe(1);
    }
  });
  it("preserves the exact canonical plaza layout and levels", () => {
    const project = projectAt("pereira-ampliada");
    const zones = resolveZones([PLAZA_BOLIVAR_ZONE], project.areas);
    const layout = layoutZoneStreetLife(zones, project.areas, project.roads, project.buildings);
    expect(layout.filter(({ kind }) => kind === "shoeshine")).toHaveLength(2);
    const originalLayout = layout.filter(({ kind }) => kind !== "shoeshine")
      .map((prop) => prop.kind === "bench" || prop.kind === "lamp" ? { ...prop, variant: 0 } : prop);
    expect(originalLayout).toHaveLength(368);
    expect(createHash("sha256").update(JSON.stringify(originalLayout)).digest("hex"))
      .toBe("4a3226c282355a839d5ee1e4478ab74bfb67534b9ef7c8ef50cbe0e84267bc22");
    expect(layout.filter(({ kind }) => kind === "planter")).toHaveLength(16);
    expect(layout.filter(({ kind }) => kind === "person" || kind === "person_standing")).toHaveLength(83);
    expect(layout.filter(({ kind }) => kind === "car" || kind === "bus")).toHaveLength(107);
    expect(layout.filter(({ kind }) => kind === "tree")).toHaveLength(25);
    expect(layout.filter(({ kind }) => kind === "palm")).toHaveLength(8);
    const levels = [0, 0, 0];
    for (const b of project.buildings) levels[zoneDetailLevel(b, zones)]++;
    expect(levels).toEqual([37987, 142, 51]);
  });

  it("requires an owner for each prop once multiple zones are active", () => {
    const project = projectAt("pereira-ampliada");
    const zones = resolveZones([PLAZA_BOLIVAR_ZONE, pointZone("distant", 100000)], project.areas);
    const layout = layoutZoneStreetLife(zones, project.areas, project.roads, project.buildings);
    expect(layout.every((prop) => Boolean(zoneOwning(prop, zones)))).toBe(true);
  });

  it.each(["pereira-centro", "pereira-ampliada"])("matches the plaza center in %s", (map) => {
    const { areas } = projectAt(map);
    const plaza = plazaPlace(areas)!;
    expect(resolveZones(ZONES, areas).find(({ zone }) => zone.id === PLAZA_BOLIVAR_ZONE.id)?.centre)
      .toEqual({ x: plaza.x, z: plaza.z });
  });

  it("omits missing areas and generates only street props for a point zone", () => {
    const zone = pointZone("center", 0);
    const unresolved: ZoneSpec = { ...zone, id: "missing", centre: { kind: "area", areaId: "missing" } };
    const resolved = resolveZones([unresolved, zone], []);
    expect(resolved.map(({ zone: entry }) => entry.id)).toEqual(["center"]);
    expect(zoneDetailLevel(building, resolved)).toBe(2);
    const layout = layoutZoneStreetLife(resolved, [], [road], []);
    expect(layout.length).toBeGreaterThan(0);
    expect(layout.every(({ kind }) => ["tree", "street_lamp", "person", "car", "bus"].includes(kind))).toBe(true);
  });

  it("uses one detail level and deterministic separation between overlapping zones", () => {
    const zones = [pointZone("east", 40), pointZone("west", 0)];
    const resolved = resolveZones(zones, []);
    const layout = layoutZoneStreetLife(resolved, [], [road], []);
    const owner = (point: Vec2) => zoneOwning(point, resolved)?.zone.id;
    expect(owner({ x: 20, z: 0 })).toBe("east");
    expect(zoneDetailLevel(building, resolved)).toBe(2);
    expect(new Set(layout.map(owner)).size).toBe(2);
    for (const left of layout) {
      for (const right of layout) {
        if (owner(left) !== owner(right)) expect(Math.hypot(left.x - right.x, left.z - right.z)).toBeGreaterThanOrEqual(0.5);
      }
    }
    expect(layoutZoneStreetLife(resolveZones([...zones].reverse(), []), [], [road], [])).toEqual(layout);
  });

  it("tracks movement, demolition and loaded landmark exclusion", () => {
    const resolved = resolveZones([pointZone("center", 0)], []);
    const levels = (list: Building[]) => list.filter((b) => zoneDetailLevel(b, resolved) > 0);
    expect(zoneDetailLevel({ ...building, position: { x: 35, z: 0 } }, resolved)).toBe(1);
    expect(levels([{ ...building, position: { x: 45, z: 0 } }])).toEqual([]);
    expect(levels([])).toEqual([]);
    expect(zoneDetailLevel({ ...building, modelId: "custom" }, resolved)).toBe(0);
    expect(zoneDetailLevel(building, resolved, new Set([building.id]))).toBe(0);
  });

  it("registers Ciudad Victoria, resolves area_osm_r6038771 in pereira-ampliada and omits when missing", () => {
    expect(ZONES.some((z) => z.id === CIUDAD_VICTORIA_ZONE.id)).toBe(true);
    const expanded = projectAt("pereira-ampliada");
    const resolved = resolveZones([CIUDAD_VICTORIA_ZONE], expanded.areas);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].centre.x).toBeCloseTo(243.6, 0);
    expect(resolved[0].centre.z).toBeCloseTo(335.8, 0);

    const central = projectAt("pereira-centro");
    const centralResolved = resolveZones([CIUDAD_VICTORIA_ZONE], central.areas);
    expect(centralResolved).toHaveLength(1);
    expect(centralResolved[0].centre.x).toBeCloseTo(242.3, 0);
    expect(resolveZones([CIUDAD_VICTORIA_ZONE], [])).toEqual([]);
  });

  it("registers the four delivered building models at their manifest footprints", () => {
    const project = projectAt("pereira-ampliada");
    const manifest = JSON.parse(readFileSync("public/models/zones/ciudad-victoria/manifest.json", "utf8"));
    for (const entry of manifest.landmarks.filter((model: { status: string }) => model.status !== "preserved")) {
      const landmark = CIUDAD_VICTORIA_ZONE.landmarks.find(({ buildingId }) => buildingId === entry.buildingId);
      const building = project.buildings.find(({ id }) => id === entry.buildingId);
      expect(landmark?.modelUrl, entry.displayName).toBe(entry.glbPath);
      expect(landmark?.model).toMatchObject({ ...entry.landmarkModelSpec, swapFootprintAxes: true });
      expect(building?.position.x).toBeCloseTo(entry.worldPosition.x, 1);
      expect(building?.position.z).toBeCloseTo(entry.worldPosition.z, 1);
      expect(building?.height).toBe(entry.landmarkModelSpec.referenceHeight);
    }
  });

  it("keeps exact Ciudad Victoria detail levels and street-life clearances without altering Plaza de Bolívar", () => {
    const project = projectAt("pereira-ampliada");
    const victoriaResolved = resolveZones([CIUDAD_VICTORIA_ZONE], project.areas);
    const loaded = new Set(CIUDAD_VICTORIA_ZONE.landmarks.map((l) => l.buildingId));

    const victoriaLevels = [0, 0, 0];
    for (const b of project.buildings) {
      victoriaLevels[zoneDetailLevel(b, victoriaResolved, loaded)]++;
    }
    expect(victoriaLevels[2]).toBe(10);
    expect(victoriaLevels[1]).toBe(13);

    const victoriaLayout = layoutZoneStreetLife(
      victoriaResolved,
      project.areas,
      project.roads,
      project.buildings
    );
    const finishes = (layout: typeof victoriaLayout) =>
      layout.filter((prop) => prop.kind === "bench" || prop.kind === "lamp").map((prop) => prop.variant);
    expect(new Set(finishes(victoriaLayout))).toEqual(new Set([0]));
    expect(victoriaLayout.length).toBeGreaterThan(20);
    expect(
      layoutZoneStreetLife(victoriaResolved, project.areas, project.roads, project.buildings)
    ).toEqual(victoriaLayout);

    const plazaResolved = resolveZones([PLAZA_BOLIVAR_ZONE], project.areas);
    const plazaLayout = layoutZoneStreetLife(
      plazaResolved,
      project.areas,
      project.roads,
      project.buildings
    );
    expect(plazaLayout).toHaveLength(370);
    expect(new Set(finishes(plazaLayout))).toEqual(new Set([1]));
  });
});
