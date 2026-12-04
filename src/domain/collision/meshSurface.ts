// A walkable surface made of the very triangles the renderer draws (pavement, junction plates, pilot
// pavement, embankments): "every height over (x, z)", read from the shared vertex and index arrays of
// the road mesh, never copied. Where an analytic profile and the drawn surface disagree (trimmed
// pavement at junctions, embankments left out of the mesh), the body follows what is drawn.
//
// Built lazily: one pass files each triangle under the 500 m sectors its bounds touch; a sector's fine
// grid is built the first time a body stands in it. A city of 2.3 million road triangles costs one
// Int32 per filing up front and a few milliseconds per sector visited.

export interface TriangleRange {
  /** Offset into `indices` (a multiple of 3) and number of indices. */
  start: number;
  count: number;
}

export interface TriangleSurface {
  heightsAt(x: number, z: number): number[];
  readonly triangles: number;
  /** Sectors whose fine grid has been built so far. */
  builtSectors(): number;
}

const SECTOR_M = 500;
const CELL_M = 8;
const OFFSET = 1 << 15;
const key = (c: number, r: number) => (c + OFFSET) * 65536 + (r + OFFSET);

export function createTriangleSurface(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  ranges: readonly TriangleRange[]
): TriangleSurface {
  // Triangle starts (offsets into `indices`) of the walkable ranges, minus those vertical in plan view.
  const starts: number[] = [];
  for (const { start, count } of ranges) {
    for (let i = start; i + 2 < start + count; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      const area = (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]) - (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a]);
      if (Math.abs(area) > 1e-6) starts.push(i);
    }
  }
  // File every triangle under the sectors its bounds touch (counting sort, typed arrays).
  const bounds = (i: number) => {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    return {
      minX: Math.min(positions[a], positions[b], positions[c]), maxX: Math.max(positions[a], positions[b], positions[c]),
      minZ: Math.min(positions[a + 2], positions[b + 2], positions[c + 2]), maxZ: Math.max(positions[a + 2], positions[b + 2], positions[c + 2]),
    };
  };
  const sectorCount = new Map<number, number>();
  const forSectors = (i: number, visit: (k: number) => void) => {
    const b = bounds(i);
    for (let c = Math.floor(b.minX / SECTOR_M); c <= Math.floor(b.maxX / SECTOR_M); c++) {
      for (let r = Math.floor(b.minZ / SECTOR_M); r <= Math.floor(b.maxZ / SECTOR_M); r++) visit(key(c, r));
    }
  };
  for (const i of starts) forSectors(i, (k) => sectorCount.set(k, (sectorCount.get(k) ?? 0) + 1));
  const sectorStart = new Map<number, number>();
  let total = 0;
  for (const [k, n] of sectorCount) {
    sectorStart.set(k, total);
    total += n;
  }
  const filed = new Int32Array(total);
  const fill = new Map(sectorStart);
  for (const i of starts) {
    forSectors(i, (k) => {
      const at = fill.get(k)!;
      filed[at] = i;
      fill.set(k, at + 1);
    });
  }

  // Fine grid of one sector, built on first use.
  const grids = new Map<number, Map<number, Int32Array>>();
  const gridOf = (sector: number) => {
    let grid = grids.get(sector);
    if (grid) return grid;
    const lists = new Map<number, number[]>();
    const from = sectorStart.get(sector), n = sectorCount.get(sector);
    if (from !== undefined && n !== undefined) {
      for (let j = from; j < from + n; j++) {
        const i = filed[j];
        const b = bounds(i);
        for (let c = Math.floor(b.minX / CELL_M); c <= Math.floor(b.maxX / CELL_M); c++) {
          for (let r = Math.floor(b.minZ / CELL_M); r <= Math.floor(b.maxZ / CELL_M); r++) {
            const k = key(c, r);
            const list = lists.get(k);
            if (list) list.push(i);
            else lists.set(k, [i]);
          }
        }
      }
    }
    grid = new Map([...lists].map(([k, list]) => [k, Int32Array.from(list)]));
    grids.set(sector, grid);
    return grid;
  };

  return {
    triangles: starts.length,
    builtSectors: () => grids.size,
    heightsAt(x, z) {
      const out: number[] = [];
      const cell = gridOf(key(Math.floor(x / SECTOR_M), Math.floor(z / SECTOR_M))).get(key(Math.floor(x / CELL_M), Math.floor(z / CELL_M)));
      if (!cell) return out;
      for (let k = 0; k < cell.length; k++) {
        const i = cell[k];
        const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
        const ax = positions[a], az = positions[a + 2], bx = positions[b], bz = positions[b + 2], cx = positions[c], cz = positions[c + 2];
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
        const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        out.push(u * positions[a + 1] + v * positions[b + 1] + (1 - u - v) * positions[c + 1]);
      }
      return out;
    },
  };
}

/** The walkable kinds of the road mesh's material groups. */
export const WALKABLE_ROAD_KINDS: ReadonlySet<string> = new Set(["pavement", "junctionPavement", "pilotPavement", "embankment"]);
