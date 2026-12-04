import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STRUCTURE_BRIDGE_IDS, STRUCTURES_WITHOUT_COLLISION, structureObstacles, type StructureColliderSet } from "../../../../src/domain/collision/structureColliders";
import { extractStructureColliders } from "../../../../scripts/collision/structureColliders";

// The Gobernación structure colliders are data extracted from Antigravity's GLB assets. If an asset
// changes, these tests fail until the colliders are extracted again
// (npx vite-node scripts/collision/extract-structure-colliders.ts).

const committed = JSON.parse(readFileSync("src/domain/world/gobernacionStructureColliders.json", "utf8")) as StructureColliderSet;
const manifest = JSON.parse(readFileSync("public/models/zones/gobernacion/manifest.json", "utf8")) as {
  bridgeStructures: { id: string; bridgeIds: string[]; sha256: string }[];
};

describe("Gobernación structure colliders", () => {
  it("match a fresh extraction from the shipped GLB assets, byte for byte", () => {
    expect(extractStructureColliders()).toEqual(committed);
  });

  it("record the SHA-256 the manifest lists for each asset", () => {
    for (const asset of committed.assets) {
      expect(asset.sha256).toBe(manifest.bridgeStructures.find((b) => b.id === asset.assetId)!.sha256);
    }
  });

  it("cover every vehicular structure asset and leave out only the two documented pedestrian bridges", () => {
    const ids = manifest.bridgeStructures.map((b) => b.id);
    expect([...committed.assets.map((a) => a.assetId), ...Object.keys(STRUCTURES_WITHOUT_COLLISION)].sort()).toEqual([...ids].sort());
  });

  it("name the same bridges as the manifest, the list the renderer uses to skip generic piers", () => {
    expect([...STRUCTURE_BRIDGE_IDS].sort()).toEqual(manifest.bridgeStructures.flatMap((b) => b.bridgeIds).sort());
  });

  it("decode into thin walls with a height range each", () => {
    const walls = committed.assets.flatMap(structureObstacles);
    expect(walls.length).toBe(committed.assets.reduce((n, a) => n + a.walls.length / 6, 0));
    for (const w of walls) {
      expect(w.shape.kind).toBe("wall");
      expect(w.yMax).toBeGreaterThanOrEqual(w.yMin);
    }
  });
});
