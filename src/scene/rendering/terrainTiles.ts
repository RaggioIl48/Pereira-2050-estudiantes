import { BufferAttribute, BufferGeometry } from "three";
import type { TerrainGrid } from "../../domain/terrain";

const TILE_CELLS = 64;

function terrainIndices(cols: number, rows: number, result: Uint32Array | Uint16Array): void {
  let write = 0;
  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const a = row * cols + col;
      const b = a + 1;
      const c = a + cols;
      // Same diagonal as heightAt, including at tile borders.
      result[write++] = a;
      result[write++] = c;
      result[write++] = b;
      result[write++] = b;
      result[write++] = c;
      result[write++] = c + 1;
    }
  }
}

/** Keep the original surface and UVs, but give Three.js a local frustum bound per mesh. */
export function buildTerrainTiles(grid: TerrainGrid, tileCells = TILE_CELLS): BufferGeometry[] {
  const { cols, rows, cellSize, minX, minZ, heights } = grid;
  const positions = new Float32Array(cols * rows * 3);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      positions[i * 3] = minX + col * cellSize;
      positions[i * 3 + 1] = heights[i];
      positions[i * 3 + 2] = minZ + row * cellSize;
    }
  }
  // Calculate normals before splitting to preserve lighting across every shared edge. The
  // full mesh is temporary CPU data. Each tile owns its compact 16-bit GPU index and vertices.
  const full = new BufferGeometry();
  const fullIndices = new Uint32Array((cols - 1) * (rows - 1) * 6);
  terrainIndices(cols, rows, fullIndices);
  full.setAttribute("position", new BufferAttribute(positions, 3));
  full.setIndex(new BufferAttribute(fullIndices, 1));
  full.computeVertexNormals();
  const normals = full.getAttribute("normal").array;

  const tiles: BufferGeometry[] = [];
  for (let z = 0; z < rows - 1; z += tileCells) {
    const height = Math.min(tileCells + 1, rows - z);
    for (let x = 0; x < cols - 1; x += tileCells) {
      const width = Math.min(tileCells + 1, cols - x);
      const tilePositions = new Float32Array(width * height * 3);
      const tileNormals = new Float32Array(width * height * 3);
      const uvs = new Float32Array(width * height * 2);
      for (let row = 0; row < height; row++) {
        const start = ((z + row) * cols + x) * 3;
        const end = start + width * 3;
        tilePositions.set(positions.subarray(start, end), row * width * 3);
        tileNormals.set(normals.subarray(start, end), row * width * 3);
        for (let col = 0; col < width; col++) {
          const i = (row * width + col) * 2;
          uvs[i] = (x + col) / (cols - 1);
          uvs[i + 1] = 1 - (z + row) / (rows - 1);
        }
      }
      const indices = new Uint16Array((width - 1) * (height - 1) * 6);
      terrainIndices(width, height, indices);
      const tile = new BufferGeometry();
      tile.setAttribute("position", new BufferAttribute(tilePositions, 3));
      tile.setAttribute("normal", new BufferAttribute(tileNormals, 3));
      tile.setAttribute("uv", new BufferAttribute(uvs, 2));
      tile.setIndex(new BufferAttribute(indices, 1));
      tile.computeBoundingBox();
      tile.computeBoundingSphere();
      tiles.push(tile);
    }
  }
  return tiles;
}
