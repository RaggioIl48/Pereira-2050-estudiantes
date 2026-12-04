import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deleteBuilding } from "../../../src/domain/commands/buildings";
import { isEmblematic } from "../../../src/domain/world/emblematic";
import placements from "../../../src/domain/world/sanJose.models.json";
import { attachSanJose, PEREIRA_PLAZA_ID, SAN_JOSE_ZONE } from "../../../src/domain/world/sanJoseSector";
import { worldToProject } from "../../../src/domain/world/worldToProject";
import { ZONES } from "../../../src/domain/world/zones";
import { inspectGlb } from "../../../src/persistence/modelAsset";
import { parseProject, serializeProject } from "../../../src/persistence/serialize";
import { landmarkPlacement } from "../../../src/scene/geometry/cathedralModel";

const base = worldToProject(JSON.parse(readFileSync("public/data/pereira-ampliada/world.json", "utf8")));
const city = attachSanJose(base);
const NOW = "2026-12-03T12:00:00.000Z";

describe("San José sector", () => {
  it("adds Pereira Plaza once, as an editable building that was missing from the dataset", () => {
    expect(base.buildings.some(({ id }) => id === PEREIRA_PLAZA_ID)).toBe(false);
    const plaza = city.buildings.filter(({ id }) => id === PEREIRA_PLAZA_ID);
    expect(plaza).toHaveLength(1);
    expect(plaza[0]).toMatchObject({ type: "comercial", height: 16, heightSource: "default" });
    expect(city.buildings).toHaveLength(base.buildings.length + 1);
    expect(attachSanJose(city)).toBe(city);
  });

  it("does not restore Pereira Plaza in a saved project that removed it", () => {
    const removed = deleteBuilding(city, PEREIRA_PLAZA_ID);
    const loaded = parseProject(serializeProject(removed, NOW));
    if (!loaded.ok) throw Error(loaded.errors.join("\n"));
    expect(loaded.project.buildings.some(({ id }) => id === PEREIRA_PLAZA_ID)).toBe(false);
  });

  it("places every sector model on its building at the authored size, with a self-contained GLB", () => {
    const landmarks = ZONES.flatMap((zone) => zone.landmarks);
    for (const [buildingId, placement] of Object.entries(placements)) {
      const matches = landmarks.filter((entry) => entry.buildingId === buildingId);
      expect(matches, buildingId).toHaveLength(1);
      const bytes = readFileSync(`public/${matches[0].modelUrl}`);
      expect(() => inspectGlb(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))).not.toThrow();
      expect(bytes.byteLength).toBeLessThan(700 * 1024);

      const building = city.buildings.find(({ id }) => id === buildingId)!;
      const [x, y, z] = placement.sizeM;
      const placed = landmarkPlacement(building, matches[0].model, { x, y, z });
      expect(placed.size[0]).toBeCloseTo(x, 1);
      expect(placed.size[1]).toBeCloseTo(y, 1);
      expect(placed.size[2]).toBeCloseTo(z, 1);
      expect(placed.sink).toBeCloseTo(placement.baseDropM, 3);
      // The model stays on its building (McDonald's sidewalk totem and palms move its box centre ~3 m south).
      expect(Math.hypot(placed.centre.x - building.position.x, placed.centre.z - building.position.z)).toBeLessThan(3.5);
    }
  });

  it("treats modelled sector landmarks as emblematic, like every other zone landmark", () => {
    for (const buildingId of Object.keys(placements)) {
      expect(isEmblematic(city.buildings.find(({ id }) => id === buildingId)!), buildingId).toBe(true);
    }
  });

  it("registers its own zone", () => {
    expect(ZONES).toContain(SAN_JOSE_ZONE);
  });
});
