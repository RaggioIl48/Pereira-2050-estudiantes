import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { demolishBuilding, updateBuilding } from "../../../src/domain/commands/buildings";
import type { UrbanProject } from "../../../src/domain/types";
import {
  LA_REBECA_INFILL_PREFIX,
  attachLaRebecaInfill,
} from "../../../src/domain/world/laRebecaInfill";
import { LA_REBECA_PARK_AREA_ID, POPULAR_MODELO_AREA_ID } from "../../../src/domain/world/laRebecaSector";
import { worldToProject, type WorldData } from "../../../src/domain/world/worldToProject";
import { createAutosave, type KeyValueStore } from "../../../src/persistence/autosave";
import { loadWorld } from "../../../src/persistence/loadWorld";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";
import { defaultProject } from "../../../src/seed/defaultProject";
import infillData from "../../../src/domain/world/laRebecaInfill.data.json";

const now = "2026-12-03T13:00:00.000Z";
const expectedCount = infillData.buildings.length;

function infillBuildings(project: UrbanProject) {
  return project.buildings.filter((b) => b.id.startsWith(LA_REBECA_INFILL_PREFIX));
}

function pointInPoly(x: number, z: number, poly: ReadonlyArray<{ x: number; z: number }>) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

describe("La Rebeca–Comfamiliar AMCO Construccion 2026 infill", () => {
  it("loads all verified AMCO footprints in loadWorld without touching appliedSectorIds or roads", async () => {
    vi.stubGlobal(
      "fetch",
      async (path: string) => new Response(Uint8Array.from(await readFile("public" + path)))
    );
    try {
      const { project } = await loadWorld("/data/pereira-ampliada/");
      const added = infillBuildings(project);
      expect(expectedCount).toBeGreaterThanOrEqual(80);
      expect(added).toHaveLength(expectedCount);
      expect(new Set(added.map((b) => b.id)).size).toBe(expectedCount);
      expect(added.every((b) => b.footprint && b.heightSource === "levels")).toBe(true);
      expect(project.metadata.appliedSectorIds).toEqual(["pinares-alamos", "san-jose-pereira-plaza-v1"]);
      expect(project.metadata.attribution).toContain("AMCO Construccion 2026 (La Rebeca)");
      expect(project.roads.some((r) => r.id.startsWith(LA_REBECA_INFILL_PREFIX))).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  }, 40_000);

  it("stays strictly inside exclusive La Rebeca–Comfamiliar bounds and clear of parks & collision pads", () => {
    const world = JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")) as WorldData;
    const collision = JSON.parse(
      readFileSync("public/models/zones/la-rebeca/collision-manifest.json", "utf8")
    ) as { walkableSurfaces: Array<{ id: string; polygon: Array<{ x: number; z: number }> }> };
    const project = attachLaRebecaInfill(worldToProject(world));
    const added = infillBuildings(project);
    const parks = world.areas.filter(
      (a) => a.id === LA_REBECA_PARK_AREA_ID || a.id === POPULAR_MODELO_AREA_ID
    );
    const pads = collision.walkableSurfaces.filter((s) => s.id.startsWith("comfamiliar-"));

    for (const b of added) {
      // Strictly east of Parque Arboleda and outside Ciudad Victoria / Olaya / 30 de Agosto
      expect(b.position.x, b.id).toBeGreaterThanOrEqual(1360);
      expect(b.position.x, b.id).toBeLessThanOrEqual(1775);
      expect(b.position.z, b.id).toBeGreaterThanOrEqual(590);
      expect(b.position.z, b.id).toBeLessThanOrEqual(960);

      for (const park of parks) {
        expect(pointInPoly(b.position.x, b.position.z, park.polygon), b.id).toBe(false);
      }
      for (const pad of pads) {
        expect(pointInPoly(b.position.x, b.position.z, pad.polygon), `${b.id}:${pad.id}`).toBe(false);
      }
    }
  });

  it("preserves edits, appearance overrides, and demolitions over v3 export/import and autosave", async () => {
    const seeded = attachLaRebecaInfill({
      ...defaultProject,
      metadata: {
        ...defaultProject.metadata,
        datasetId: "pereira-ampliada",
        bounds: { minX: -6355.87, maxX: 3173.17, minZ: -1076.23, maxZ: 3260.37 },
      },
    });
    const [edited, demolished] = infillBuildings(seeded);
    expect(edited).toBeDefined();
    expect(demolished).toBeDefined();

    let proposal = updateBuilding(seeded, edited.id, { height: 18 });
    proposal = {
      ...proposal,
      buildings: proposal.buildings.map((b) =>
        b.id === edited.id ? { ...b, appearance: { materials: { facade: "Brick_9e4f36" } } } : b
      ),
    };
    proposal = demolishBuilding(proposal, demolished.id);

    let stored: string | null = null;
    const store: KeyValueStore = {
      async get() {
        return stored;
      },
      async set(_key, value) {
        stored = value;
      },
      async delete() {
        stored = null;
      },
    };
    const autosave = createAutosave(store);
    await autosave.save(proposal, now);
    const loaded = await autosave.load();
    expect(loaded?.ok).toBe(true);
    if (!loaded || !loaded.ok) return;
    expect(loaded.project.schemaVersion).toBe(3);
    expect(infillBuildings(loaded.project)).toHaveLength(expectedCount - 1);
    expect(loaded.project.buildings.find((b) => b.id === edited.id)).toMatchObject({
      height: 18,
      appearance: { materials: { facade: "Brick_9e4f36" } },
    });
    expect(loaded.project.buildings.some((b) => b.id === demolished.id)).toBe(false);

    const parsed = parseProject(serializeProject(proposal, now));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(infillBuildings(parsed.project)).toHaveLength(expectedCount - 1);
    expect(parsed.project.buildings.find((b) => b.id === edited.id)).toMatchObject({
      height: 18,
      appearance: { materials: { facade: "Brick_9e4f36" } },
    });
    expect(parsed.project.buildings.some((b) => b.id === demolished.id)).toBe(false);
  });

  it("is idempotent and ignores projects outside pereira-ampliada or missing bounds", () => {
    expect(infillBuildings(attachLaRebecaInfill(defaultProject))).toHaveLength(0);
    const full = attachLaRebecaInfill({
      ...defaultProject,
      metadata: {
        ...defaultProject.metadata,
        datasetId: "pereira-ampliada",
        bounds: { minX: -6355.87, maxX: 3173.17, minZ: -1076.23, maxZ: 3260.37 },
      },
    });
    const twice = attachLaRebecaInfill(full);
    expect(infillBuildings(twice)).toHaveLength(expectedCount);
  });

  it("adds the sector to older v3 saves once and preserves a complete demolition", () => {
    const legacy: UrbanProject = {
      ...defaultProject,
      metadata: {
        ...defaultProject.metadata,
        datasetId: "pereira-ampliada",
        bounds: { minX: -6355.87, maxX: 3173.17, minZ: -1076.23, maxZ: 3260.37 },
      },
    };
    const imported = parseProject(serializeProject(legacy, now));
    if (!imported.ok) throw new Error("Could not import pre-sector v3 project");
    expect(infillBuildings(imported.project)).toHaveLength(82);

    const cleared = infillBuildings(imported.project).reduce(
      (project, building) => demolishBuilding(project, building.id),
      imported.project
    );
    const reloaded = parseProject(serializeProject(cleared, now));
    if (!reloaded.ok) throw new Error("Could not reload v3 project");
    expect(infillBuildings(reloaded.project)).toHaveLength(0);
  });
});
