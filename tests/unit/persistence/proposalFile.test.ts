import { describe, expect, it } from "vitest";
import { buildExportFilename, CURRENT_SCHEMA_VERSION, parseProject, serializeProject } from "../../../src/persistence/serialize";
import { startProposal } from "../../../src/domain/proposal";
import { demolishBuilding, setBuildingAppearance } from "../../../src/domain/commands/buildings";
import { defaultProject } from "../../../src/seed/defaultProject";
import type { UrbanProject } from "../../../src/domain/types";

const draft = {
  groupName: "Los Guayacanes",
  sector: "Ciudad Victoria",
  title: "Una estación más verde",
  problem: "Hace mucho calor.",
  solution: "Más árboles.",
};
const NOW = "2026-11-24T10:00:00.000Z";

/** A delivered proposal: a facade repainted and three trees planted. */
function deliveredProposal(): UrbanProject {
  const started = startProposal(defaultProject, draft, NOW);
  const painted = setBuildingAppearance(started, started.buildings[0].id, { materials: { facade: "Brick_9e4934" } });
  return {
    ...painted,
    props: [1, 2, 3].map((n) => ({ id: `prop_${n}`, elementId: "arbol-guayacan-amarillo", position: { x: n * 10, z: 5 }, rotationDeg: n })),
  };
}

describe("exporting and importing a proposal", () => {
  it("round-trips every editable element and the description, without changing the schema version", () => {
    const original = deliveredProposal();
    const result = parseProject(serializeProject(original, NOW));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(CURRENT_SCHEMA_VERSION).toBe(3);
    expect(result.project.metadata.proposal).toEqual(original.metadata.proposal);
    expect(result.project.props).toEqual(original.props);
    expect(result.project.buildings).toEqual(original.buildings);
    expect(result.project.buildings[0].appearance?.materials?.facade).toBe("Brick_9e4934");
    expect(result.project.roads).toEqual(original.roads);
  });

  it("names the file after the group and the title so the teacher can tell them apart", () => {
    expect(buildExportFilename(deliveredProposal(), NOW)).toBe("pereira3d-los-guayacanes-una-estacion-mas-verde-2026-11-24.json");
  });

  it("keeps the usual file name for a project without a proposal", () => {
    expect(buildExportFilename(defaultProject, NOW)).toMatch(/^pereira3d-plaza-de-bolivar/);
  });
});

describe("compatibility", () => {
  it("opens a project saved before proposals existed: no proposal, nothing else changes", () => {
    const result = parseProject(serializeProject(defaultProject, NOW));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.project.metadata.proposal).toBeUndefined();
  });

  it("opens an older v2 file and leaves the description empty", () => {
    const result = parseProject(JSON.stringify({ ...defaultProject, schemaVersion: 2 }));
    expect(result.ok && result.project.schemaVersion).toBe(3);
  });

  it("still refuses a file from a newer schema, proposal or not", () => {
    const newer = JSON.stringify({ ...deliveredProposal(), schemaVersion: 4 });
    expect(parseProject(newer)).toEqual({ ok: false, errors: ["Este archivo es de una versión más nueva"] });
  });

  it("rejects a description with the wrong shape instead of importing garbage", () => {
    const broken = JSON.parse(serializeProject(deliveredProposal(), NOW));
    broken.metadata.proposal.title = 42;
    expect(parseProject(JSON.stringify(broken)).ok).toBe(false);
    const huge = JSON.parse(serializeProject(deliveredProposal(), NOW));
    huge.metadata.proposal.solution = "x".repeat(5000);
    expect(parseProject(JSON.stringify(huge)).ok).toBe(false);
  });
});

it("preserves group metadata, sector demolitions and optional OSM road IDs together in v3", () => {
  const seed = {
    ...defaultProject,
    metadata: {
      ...defaultProject.metadata,
      datasetId: "pereira-ampliada",
      bounds: { minX: -6355.87, maxX: 3173.17, minZ: -1076.23, maxZ: 3260.37 },
    },
    roads: [{
      id: "school-road", type: "calle" as const, width: 8, osmId: 12345,
      nodes: [
        { id: "school-road-start", position: { x: 0, z: 0 } },
        { id: "school-road-end", position: { x: 15, z: 12 } },
      ],
    }],
  };
  const before = parseProject(serializeProject(startProposal(seed, draft, NOW), NOW));
  if (!before.ok) throw Error(before.errors.join("\n"));
  const pilot = before.project.buildings.filter(({ id }) => id.startsWith("gis_pinares-alamos_"));
  expect(pilot).toHaveLength(40);
  const edited = pilot.reduce((project, { id }) => demolishBuilding(project, id), before.project);
  const after = parseProject(serializeProject(edited, NOW));
  if (!after.ok) throw Error(after.errors.join("\n"));
  expect(after.project.schemaVersion).toBe(3);
  expect(after.project.metadata.proposal).toEqual(before.project.metadata.proposal);
  expect(after.project.metadata.appliedSectorIds).toEqual(["pinares-alamos", "san-jose-pereira-plaza-v1"]);
  const infill = before.project.buildings.filter(({ id }) => id.startsWith("amco_la-rebeca_"));
  expect(infill).toHaveLength(82);
  expect(after.project.buildings.filter(({ id }) => id !== "bld_osm_w128799665")).toEqual([...seed.buildings, ...infill]);
  expect(after.project.roads).toEqual(seed.roads);
});
