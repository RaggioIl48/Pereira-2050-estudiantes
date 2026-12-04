export interface TerrainGrid {
  cols: number;
  rows: number;
  cellSize: number;
  minX: number;
  minZ: number;
  /** Row-major heights in metres, relative to the plaza. */
  heights: ArrayLike<number>;
}

export type GroundFn = (x: number, z: number) => number;

/** Height on the terrain surface. Uses the same triangles as the rendered mesh, so objects sit on it. */
export function heightAt(grid: TerrainGrid, x: number, z: number): number {
  const maxCol = grid.cols - 1;
  const maxRow = grid.rows - 1;
  const gx = Math.max(0, Math.min(maxCol, (x - grid.minX) / grid.cellSize));
  const gz = Math.max(0, Math.min(maxRow, (z - grid.minZ) / grid.cellSize));
  const col = Math.min(maxCol - 1, Math.floor(gx));
  const row = Math.min(maxRow - 1, Math.floor(gz));
  const fx = gx - col;
  const fz = gz - row;
  const at = (c: number, r: number) => grid.heights[r * grid.cols + c];
  if (fx + fz <= 1) {
    return at(col, row) * (1 - fx - fz) + at(col + 1, row) * fx + at(col, row + 1) * fz;
  }
  return at(col + 1, row + 1) * (fx + fz - 1) + at(col + 1, row) * (1 - fz) + at(col, row + 1) * (1 - fx);
}

export interface TerrainHit {
  distance: number;
  point: [number, number, number];
}

const maxHeights = new WeakMap<TerrainGrid, number>();

function maxHeight(grid: TerrainGrid): number {
  let cached = maxHeights.get(grid);
  if (cached === undefined) {
    cached = -Infinity;
    for (let i = 0; i < grid.heights.length; i++) cached = Math.max(cached, grid.heights[i]);
    maxHeights.set(grid, cached);
  }
  return cached;
}

/** Marches a ray over the height field. `direction` must be normalised. */
export function raycastTerrain(
  grid: TerrainGrid,
  origin: [number, number, number],
  direction: [number, number, number],
  maxDistance = 8000
): TerrainHit | null {
  const step = grid.cellSize / 2;
  const top = maxHeight(grid);
  const maxX = grid.minX + (grid.cols - 1) * grid.cellSize;
  const maxZ = grid.minZ + (grid.rows - 1) * grid.cellSize;
  const pointAt = (t: number): [number, number, number] => [
    origin[0] + direction[0] * t,
    origin[1] + direction[1] * t,
    origin[2] + direction[2] * t,
  ];
  let previous = 0;
  for (let t = 0; t <= maxDistance; t += step) {
    const [x, y, z] = pointAt(t);
    if (y > top && direction[1] >= 0) return null;
    const inside = x >= grid.minX && x <= maxX && z >= grid.minZ && z <= maxZ;
    if (inside && y <= heightAt(grid, x, z)) {
      let low = previous;
      let high = t;
      for (let i = 0; i < 12; i++) {
        const mid = (low + high) / 2;
        const p = pointAt(mid);
        if (p[1] <= heightAt(grid, p[0], p[2])) high = mid;
        else low = mid;
      }
      return { distance: high, point: pointAt(high) };
    }
    previous = t;
  }
  return null;
}
