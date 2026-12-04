/**
 * Sector grid (SECTORES-1): splits one indexed triangle mesh that covers the whole territory into
 * square cells of the ground plane, so that the renderer can cull, and later level-of-detail, each
 * part of the city on its own.
 *
 * This is derived render data only. It reads positions and indices and never sees, changes or stores
 * the editable entities (`UrbanProject`): hiding a cell hides pixels, not roads.
 *
 * Every triangle belongs to the cell of its centroid (x, z), whole, so no triangle is clipped or
 * duplicated and the union of the cells is exactly the input. Inside a cell the triangles keep the
 * order of the input groups and, within a group, their input order.
 */

export interface SectorGroup {
  start: number;
  count: number;
  materialIndex: number;
}

export interface SectorBox {
  min: [number, number, number];
  max: [number, number, number];
}

export interface SectorPart {
  /** Cell column and row: the cell spans [ix·size, (ix+1)·size) in x and the same in z. */
  ix: number;
  iz: number;
  /** Indices of this cell's triangles (into the shared vertex arrays), grouped like the input. */
  indices: Uint32Array;
  groups: SectorGroup[];
  /** Bounds of the vertices this cell's triangles use. */
  box: SectorBox;
}

const KEY_OFFSET = 1 << 15;
const cellKey = (ix: number, iz: number) => (ix + KEY_OFFSET) * (1 << 16) + (iz + KEY_OFFSET);

/**
 * Partitions `indices` (triangles) by the cell of each triangle's centroid. Groups describe ranges
 * of `indices` and their material; with no groups the whole index range is material 0.
 * The inputs are not modified. Cells are returned sorted by row, then column.
 */
export function partitionTriangles(
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
  groups: readonly SectorGroup[],
  cellSize: number,
): SectorPart[] {
  if (!(cellSize > 0)) throw new Error("cellSize must be positive");
  const ranges = groups.length ? groups : [{ start: 0, count: indices.length, materialIndex: 0 }];
  const triangleCount = Math.floor(indices.length / 3);
  // Cell of every triangle start (indices offset / 3), -1 where no group covers it.
  const cellOf = new Int32Array(triangleCount).fill(-1);
  const cellIds = new Map<number, number>();
  const cells: { ix: number; iz: number; perGroup: number[]; total: number; box: SectorBox }[] = [];

  ranges.forEach((range, g) => {
    const first = Math.ceil(range.start / 3);
    const end = Math.floor((range.start + range.count) / 3);
    for (let t = first; t < end; t++) {
      const a = indices[t * 3] * 3, b = indices[t * 3 + 1] * 3, c = indices[t * 3 + 2] * 3;
      const ix = Math.floor((positions[a] + positions[b] + positions[c]) / 3 / cellSize);
      const iz = Math.floor((positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3 / cellSize);
      const key = cellKey(ix, iz);
      let id = cellIds.get(key);
      if (id === undefined) {
        id = cells.length;
        cellIds.set(key, id);
        cells.push({
          ix, iz, perGroup: new Array(ranges.length).fill(0), total: 0,
          box: { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] },
        });
      }
      const cell = cells[id];
      cell.perGroup[g]++;
      cell.total++;
      for (const v of [a, b, c]) {
        for (let k = 0; k < 3; k++) {
          const value = positions[v + k];
          if (value < cell.box.min[k]) cell.box.min[k] = value;
          if (value > cell.box.max[k]) cell.box.max[k] = value;
        }
      }
      cellOf[t] = id;
    }
  });

  // Second pass: copy each triangle into its cell, at the running offset of its group.
  const parts = cells.map((cell) => {
    const groupsOut: SectorGroup[] = [];
    const cursor: number[] = [];
    let offset = 0;
    cell.perGroup.forEach((triangles, g) => {
      cursor[g] = offset;
      if (triangles > 0) groupsOut.push({ start: offset, count: triangles * 3, materialIndex: ranges[g].materialIndex });
      offset += triangles * 3;
    });
    return { ix: cell.ix, iz: cell.iz, indices: new Uint32Array(cell.total * 3), groups: groupsOut, box: cell.box, cursor };
  });
  ranges.forEach((range, g) => {
    const first = Math.ceil(range.start / 3);
    const end = Math.floor((range.start + range.count) / 3);
    for (let t = first; t < end; t++) {
      const part = parts[cellOf[t]];
      const at = part.cursor[g];
      part.indices[at] = indices[t * 3];
      part.indices[at + 1] = indices[t * 3 + 1];
      part.indices[at + 2] = indices[t * 3 + 2];
      part.cursor[g] = at + 3;
    }
  });

  return parts
    .map(({ ix, iz, indices: cellIndices, groups: cellGroups, box }) => ({ ix, iz, indices: cellIndices, groups: cellGroups, box }))
    .sort((p, q) => p.iz - q.iz || p.ix - q.ix);
}
