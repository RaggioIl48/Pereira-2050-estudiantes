import { describe, expect, it } from "vitest";
import { Box3, Vector3 } from "three";
import { buildTerrainTiles } from "../../../src/scene/rendering/terrainTiles";

describe("terrain render tiles", () => {
  it("preserves each triangle and matches positions, normals and UVs on partial tiles' shared edge", () => {
    const grid = { cols: 4, rows: 3, minX: -8, minZ: 5, cellSize: 2, heights: [0, 0, 1, 7, 0, 1, 2, 6, 1, 2, 3, 5] };
    const tiles = buildTerrainTiles(grid, 2);
    expect(tiles).toHaveLength(2);
    expect(Array.from(tiles[0].index!.array)).toEqual([0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5, 3, 6, 4, 4, 6, 7, 4, 7, 5, 5, 7, 8]);
    expect(Array.from(tiles[1].index!.array)).toEqual([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
    for (const attr of ["position", "normal", "uv"]) {
      const left = tiles[0].getAttribute(attr);
      const right = tiles[1].getAttribute(attr);
      for (let row = 0; row < grid.rows; row++) {
        expect(left.array.slice((row * 3 + 2) * left.itemSize, (row * 3 + 3) * left.itemSize))
          .toEqual(right.array.slice(row * 2 * right.itemSize, (row * 2 + 1) * right.itemSize));
      }
    }
    expect(tiles[0].boundingBox).toEqual(new Box3(new Vector3(-8, 0, 5), new Vector3(-4, 3, 9)));
    expect(tiles[1].boundingBox).toEqual(new Box3(new Vector3(-4, 1, 5), new Vector3(-2, 7, 9)));
    expect(tiles[0].boundingSphere!.radius).toBeGreaterThan(0);
  });
});
