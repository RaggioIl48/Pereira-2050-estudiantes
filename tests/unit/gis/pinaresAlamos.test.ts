import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { demolishBuilding, updateBuilding } from "../../../src/domain/commands/buildings";
import type { UrbanProject } from "../../../src/domain/types";
import { createAutosave, type KeyValueStore } from "../../../src/persistence/autosave";
import { loadWorld } from "../../../src/persistence/loadWorld";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";
import { defaultProject } from "../../../src/seed/defaultProject";

const sectorId = "pinares-alamos";
// The San José supplement (Pereira Plaza) applies to the same city projects.
const allSectorIds = [sectorId, "san-jose-pereira-plaza-v1"];
const isPlaza = ({ id }: { id: string }) => id === "bld_osm_w128799665";
const prefix = "gis_pinares-alamos_bld_amco_";
const now = "2026-11-24T18:00:00.000Z";
const bounds = { minX: -6355.87, maxX: 3173.17, minZ: -1076.23, maxZ: 3260.37 };

function sectorBuildings(project: UrbanProject) {
  return project.buildings.filter((building) => building.id.startsWith(prefix));
}

function legacyProposal(): UrbanProject {
  return {
    ...defaultProject,
    metadata: { ...defaultProject.metadata, datasetId: "pereira-ampliada", bounds },
    props: [
      {
        id: "student_tree",
        elementId: "tree-large",
        position: { x: 700, z: 1400 },
        rotationDeg: 50,
      },
    ],
  };
}

function importProject(text: string) {
  const loaded = parseProject(text);
  if (!loaded.ok) throw Error(loaded.errors.join("\n"));
  return loaded.project;
}

function stripOptionalMarker(project: UrbanProject): UrbanProject {
  const { metadata } = project;
  const legacyMetadata = { ...metadata };
  delete legacyMetadata.appliedSectorIds;
  return { ...project, metadata: legacyMetadata };
}

describe("Pinares–Álamos in-place sector", () => {
  it("loads the verified 40 outlines in the reference within the original terrain and road network", async () => {
    vi.stubGlobal(
      "fetch",
      async (path: string) => new Response(Uint8Array.from(await readFile("public" + path)))
    );
    try {
      const { project, terrain } = await loadWorld("/data/pereira-ampliada/");
      const added = sectorBuildings(project);
      expect(added).toHaveLength(40);
      expect(new Set(added.map((building) => building.id)).size).toBe(40);
      expect(
        added.every((building) => building.footprint && building.heightSource === "levels")
      ).toBe(true);
      expect(project.metadata.appliedSectorIds).toEqual(allSectorIds);
      expect(project.metadata.bounds).toEqual(bounds);
      expect(terrain.cellSize).toBe(10);
      expect(
        project.roads.filter((road) => road.label === "Conexión vial Álamos – Pinares")
      ).toHaveLength(5);
      expect(project.roads.some((road) => road.id.startsWith(prefix))).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  }, 40_000);

  it("appends to legacy city projects once without replacing their edits or restoring old demolitions", () => {
    const original = legacyProposal();
    const edited = { ...original.buildings[0], height: 37, label: "Student edit" };
    const proposal = { ...original, buildings: [edited] };
    const migrated = importProject(serializeProject(proposal, now));
    expect(migrated).toMatchObject({
      schemaVersion: 3,
      roads: proposal.roads,
      areas: proposal.areas,
      props: proposal.props,
    });
    expect(migrated.metadata.bounds).toEqual(proposal.metadata.bounds);
    expect(migrated.metadata.appliedSectorIds).toEqual(allSectorIds);
    expect(migrated.buildings[0]).toEqual(edited);
    expect(sectorBuildings(migrated)).toHaveLength(40);
    expect(migrated.buildings.filter(({ id }) => !id.startsWith("amco_la-rebeca_"))).toHaveLength(42);
    expect(importProject(serializeProject(migrated, now))).toEqual(migrated);
    expect(sectorBuildings(importProject(serializeProject(defaultProject, now)))).toHaveLength(0);
  });

  it("retains the marker, height, materials and demolition over autosave and file export/import", async () => {
    const legacy = legacyProposal();
    legacy.metadata.appliedSectorIds = ["another-sector"];
    const loaded = importProject(serializeProject(legacy, now));
    const [edited, demolished] = sectorBuildings(loaded);
    expect(edited).toBeDefined();
    let proposal = updateBuilding(loaded, edited.id, { height: 23 });
    proposal = {
      ...proposal,
      buildings: proposal.buildings.map((building) =>
        building.id === edited.id
          ? { ...building, appearance: { materials: { facade: "Brick_b4583d" } } }
          : building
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
    const restored = await autosave.load();
    expect(restored).toEqual({ ok: true, project: proposal });
    expect(JSON.parse(stored!).metadata.appliedSectorIds).toEqual(["another-sector", ...allSectorIds]);
    const imported = importProject(serializeProject(proposal, now));
    expect(imported).toEqual(proposal);
    expect(sectorBuildings(imported)).toHaveLength(39);
    expect(imported.buildings.find(({ id }) => id === edited.id)).toMatchObject({
      height: 23,
      appearance: { materials: { facade: "Brick_b4583d" } },
    });
    expect(imported.buildings.some(({ id }) => id === demolished.id)).toBe(false);
    expect(sectorBuildings(loaded)).toHaveLength(40);
  });

  it("never overwrites an existing ID held by another project element", () => {
    const original = legacyProposal();
    const migrated = importProject(serializeProject(original, now));
    const [owned] = sectorBuildings(migrated);
    const road = {
      id: owned.id,
      type: "calle" as const,
      width: 8,
      nodes: [
        { id: "road_start", position: { x: 700, z: 1400 } },
        { id: "road_end", position: { x: 710, z: 1400 } },
      ],
    };
    const imported = importProject(serializeProject({ ...original, roads: [road] }, now));
    expect(imported.roads).toEqual([road]);
    expect(sectorBuildings(imported)).toHaveLength(39);
    expect(imported.buildings.some(({ id }) => id === owned.id)).toBe(false);
    expect(importProject(serializeProject(imported, now))).toEqual(imported);
  });

  it("recovers a missing marker from a surviving canonical ID without replacing or filling in buildings", () => {
    const migrated = importProject(serializeProject(legacyProposal(), now));
    const [existing] = sectorBuildings(migrated);
    expect(existing).toBeDefined();
    const oldSave = stripOptionalMarker({
      ...legacyProposal(),
      buildings: [{ ...existing, height: 49 }],
    });
    const recovered = importProject(serializeProject(oldSave, now));
    expect(recovered.buildings.filter((b) => !isPlaza(b) && !b.id.startsWith("amco_la-rebeca_"))).toEqual(oldSave.buildings);
    expect(recovered.metadata.appliedSectorIds).toEqual(allSectorIds);
  });

  it("keeps all 40 demolitions after project export, import and autosave reload", async () => {
    const initial = importProject(serializeProject(legacyProposal(), now));
    const pilot = sectorBuildings(initial);
    expect(pilot).toHaveLength(40);
    const demolished = pilot.reduce(
      (proposal, building) => demolishBuilding(proposal, building.id),
      initial
    );
    expect(sectorBuildings(demolished)).toHaveLength(0);

    const exported = serializeProject(demolished, now);
    expect(JSON.parse(exported).metadata.appliedSectorIds).toEqual(allSectorIds);
    const imported = importProject(exported);
    expect(imported.buildings.filter((b) => !isPlaza(b) && !b.id.startsWith("amco_la-rebeca_"))).toEqual(legacyProposal().buildings);
    expect(imported.metadata.appliedSectorIds).toEqual(allSectorIds);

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
    await autosave.save(imported, now);
    expect(await autosave.load()).toEqual({ ok: true, project: imported });
    expect(sectorBuildings(initial)).toHaveLength(40);
  });

  it("recovers the marker after every pilot building is demolished and an old app strips the marker", () => {
    const migrated = importProject(serializeProject(legacyProposal(), now));
    expect(sectorBuildings(migrated)).toHaveLength(40);
    const oldSave = stripOptionalMarker({
      ...migrated,
      buildings: migrated.buildings.filter(({ id }) => !id.startsWith(prefix)),
    });
    const recovered = importProject(serializeProject(oldSave, now));
    expect(sectorBuildings(recovered)).toHaveLength(0);
    expect(recovered.metadata.appliedSectorIds).toEqual(allSectorIds);
    // The plaza building survives in the save, so it is neither duplicated nor removed.
    expect(recovered.buildings).toEqual(oldSave.buildings);
  });
});
