import { describe, expect, it } from "vitest";
import { analyseFoundation } from "../../../src/domain/geometry/foundation";
import type { Building } from "../../../src/domain/types";
import {
  brickResidentialTower,
  circunvalarCafeFront,
  institutionalPodium,
  modernCommercialBlock,
} from "../../../src/domain/world/facadeSpec";
import {
  LA_REBECA_COMFAMILIAR_ZONE,
  resolveZones,
  zoneBuildingSpec,
  zoneFallbackFacadeKind,
} from "../../../src/domain/world/zones";
import {
  buildDetailedGeometry,
  buildingNeighbour,
  facadeInput,
} from "../../../src/scene/geometry/facadeKit/detailedBuildings";
import { buildFacadeBuilding, neighbourOf } from "../../../src/scene/geometry/facadeKit/facades";
import { MeshBuilder } from "../../../src/scene/geometry/facadeKit/meshBuilder";

const flat = () => 0;

const sampleBuilding = (overrides: Partial<Building> = {}): Building => ({
  id: "test-facade-bld",
  type: "comercial",
  position: { x: 1500, z: 700 },
  rotationDeg: 0,
  width: 16,
  depth: 12,
  height: 9,
  ...overrides,
});

describe("parametric FacadeSpec profiles", () => {
  it("applies custom materials, floor count, canopies, and balconies into shared material groups", () => {
    const b = new MeshBuilder();
    const spec = institutionalPodium({
      floors: 3,
      wall: "Plaster_f2f0ea",
      accent: "Paint_0b6cb8",
      canopyDepthM: 1.5,
      canopyMaterial: "Metal_24282c",
      frontFace: "south",
    });
    buildFacadeBuilding(
      b,
      {
        id: "inst-1",
        footprint: [
          { x: 0, z: 0 },
          { x: 16, z: 0 },
          { x: 16, z: 12 },
          { x: 0, z: 12 },
        ],
        ground: 0,
        bottom: 0,
        height: 9,
        facade: spec,
      },
      [],
      2
    );
    const { geometry, materials, owners } = b.build();
    expect(materials).toContain("Plaster");
    expect(materials).toContain("Paint");
    expect(materials).toContain("Metal");
    expect(materials).toContain("Glass");
    expect(owners.length).toBe(geometry.getAttribute("position").count / 3);
    expect([...new Set(owners)]).toEqual([0]);
    geometry.dispose();
  });

  it("keeps upper facades visible above shorter neighbors when ignoreShortNeighbours is set", () => {
    const input = {
      id: "tall-over-short",
      footprint: [
        { x: 0, z: 0 },
        { x: 14, z: 0 },
        { x: 14, z: 12 },
        { x: 0, z: 12 },
      ],
      ground: 0,
      bottom: 0,
      height: 12,
    };
    const shortNeighbour = neighbourOf(
      [
        { x: 0, z: 12 },
        { x: 14, z: 12 },
        { x: 14, z: 22 },
        { x: 0, z: 22 },
      ],
      3
    );

    const legacy = new MeshBuilder();
    buildFacadeBuilding(legacy, input, [shortNeighbour], 2);

    const exposed = new MeshBuilder();
    buildFacadeBuilding(
      exposed,
      { ...input, facade: modernCommercialBlock({ ignoreShortNeighbours: true }) },
      [shortNeighbour],
      2
    );

    expect(exposed.triangleCount).toBeGreaterThan(legacy.triangleCount);
  });

  it("only applies visualHeightM while building height matches referenceHeight (preserves user edits)", () => {
    const spec = {
      id: "b-height",
      archetype: "commercial_gallery",
      referenceHeight: 9,
      heightEvidence: "estimated" as const,
      facade: institutionalPodium({ visualHeightM: 4.5, floors: 1 }),
    };
    const unedited = facadeInput(sampleBuilding({ id: "b-height", height: 9 }), flat, () => spec);
    const userEdited = facadeInput(sampleBuilding({ id: "b-height", height: 15 }), flat, () => spec);

    expect(unedited.height).toBe(4.5);
    expect(userEdited.height).toBe(15);
  });

  it("assigns fallback modern/commercial facade kinds only in zones that opt into defaultFacadeKind", () => {
    const resolved = resolveZones([LA_REBECA_COMFAMILIAR_ZONE], [
      {
        id: "area_osm_r7747943",
        type: "parque",
        polygon: [
          { x: 1510, z: 685 },
          { x: 1535, z: 685 },
          { x: 1535, z: 705 },
          { x: 1510, z: 705 },
        ],
      },
    ]);
    const nearLaRebeca = sampleBuilding({ id: "unspec-near", position: { x: 1525, z: 720 } });
    const farAway = sampleBuilding({ id: "unspec-far", position: { x: 0, z: 0 } });

    expect(zoneFallbackFacadeKind(nearLaRebeca, resolved)).toBe("commercial");
    expect(zoneFallbackFacadeKind(farAway, resolved)).toBeUndefined();
  });

  it("produces deterministic geometry and clean owners across preset builders", () => {
    const list = [
      sampleBuilding({ id: "tower-1", position: { x: 0, z: 0 }, height: 21 }),
      sampleBuilding({ id: "cafe-1", position: { x: 25, z: 0 }, height: 6 }),
    ];
    const specMap = new Map([
      ["tower-1", { id: "tower-1", archetype: "highrise_carr8", heightEvidence: "derived" as const, facade: brickResidentialTower({ floors: 7 }) }],
      ["cafe-1", { id: "cafe-1", archetype: "commercial_gallery", heightEvidence: "derived" as const, facade: circunvalarCafeFront({ floors: 2 }) }],
    ]);
    const a = buildDetailedGeometry(list, flat, list.map(buildingNeighbour), () => 2, (id) => specMap.get(id));
    const b = buildDetailedGeometry(list, flat, list.map(buildingNeighbour), () => 2, (id) => specMap.get(id));

    expect(Array.from(a.geometry.getAttribute("position").array)).toEqual(
      Array.from(b.geometry.getAttribute("position").array)
    );
    expect(new Set(a.owners)).toEqual(new Set([0, 1]));
    a.geometry.dispose();
    b.geometry.dispose();
  });

  it("supports editing height on newly curated corridor specs while preserving selection owners", () => {
    const spec = zoneBuildingSpec("bld_osm_w806206853");
    expect(spec?.facade).toBeDefined();
    const baseBld = sampleBuilding({ id: "bld_osm_w806206853", height: 24, width: 22, depth: 18 });
    const tallerBld = sampleBuilding({ id: "bld_osm_w806206853", height: 30, width: 22, depth: 18 });

    const baseGeom = buildDetailedGeometry([baseBld], flat, [], () => 2, (id) => zoneBuildingSpec(id));
    const tallerGeom = buildDetailedGeometry([tallerBld], flat, [], () => 2, (id) => zoneBuildingSpec(id));

    baseGeom.geometry.computeBoundingBox();
    tallerGeom.geometry.computeBoundingBox();
    expect(tallerGeom.geometry.boundingBox!.max.y).toBeGreaterThan(baseGeom.geometry.boundingBox!.max.y);
    expect(new Set(tallerGeom.owners)).toEqual(new Set([0]));
    baseGeom.geometry.dispose();
    tallerGeom.geometry.dispose();
  });

  it("supports Wave 2 corridor buildings on sloped terrain with editable height and clean owners", () => {
    const slope = (_x: number, z: number) => 42 - (z - 750) * 0.12;
    for (const [id, height] of [
      ["bld_osm_w1576373790", 9],
      ["bld_osm_w806206895", 9],
      ["bld_osm_w806206884", 6],
    ] as const) {
      const spec = zoneBuildingSpec(id);
      expect(spec?.facade, id).toBeDefined();
      const baseBld = sampleBuilding({ id, height, width: 16, depth: 12 });
      const foundation = analyseFoundation(baseBld, slope);
      expect(foundation.maxFloatM, id).toBeLessThanOrEqual(0);

      const baseGeom = buildDetailedGeometry([baseBld], slope, [], () => 2, (bid) => zoneBuildingSpec(bid));
      const tallerGeom = buildDetailedGeometry(
        [{ ...baseBld, height: height + 6 }],
        slope,
        [],
        () => 2,
        (bid) => zoneBuildingSpec(bid)
      );
      baseGeom.geometry.computeBoundingBox();
      tallerGeom.geometry.computeBoundingBox();
      expect(tallerGeom.geometry.boundingBox!.max.y, id).toBeGreaterThan(baseGeom.geometry.boundingBox!.max.y);
      expect(new Set(tallerGeom.owners), id).toEqual(new Set([0]));
      baseGeom.geometry.dispose();
      tallerGeom.geometry.dispose();
    }
  });
});
