import { aabbOf, shapeBounds, type Aabb2, type PlanShape } from "./shapes";

// SOLID OBSTACLES. Every solid of the city is a vertical prism: a plan shape between two heights, owned
// by a source (a building, a bridge, a structure asset). The index is a uniform hash grid in plan view;
// editing a building replaces only its own source, so one edit touches a handful of cells, never the
// whole city. Nothing here depends on what the renderer shows: hidden sectors, LOD and instancing do not
// add or remove obstacles.

export type ObstacleKind =
  /** A building footprint, from the ground to its roof. */
  | "building"
  /** A barrier along the edge of a bridge deck. */
  | "parapet"
  /** A column or pier under a deck. */
  | "pier"
  /** The underside of a deck: a ceiling for whatever passes below it. */
  | "deck"
  /** A piece of a structure asset (abutments, girders, railings of the Gobernación bridges). */
  | "structure";

export interface Obstacle {
  /** Stable within its source: `${source}#${n}`. */
  id: string;
  source: string;
  kind: ObstacleKind;
  shape: PlanShape;
  /** Vertical extent of the solid, world metres. */
  yMin: number;
  yMax: number;
}

export interface IndexedObstacle extends Obstacle {
  bounds: Aabb2;
}

export interface ObstacleIndexStats {
  sources: number;
  obstacles: number;
  cells: number;
  /** Queries answered since the index was created, and obstacles they tested. */
  queries: number;
  tested: number;
}

export interface ObstacleIndex {
  /** Replaces every obstacle of `source` (an empty list removes it). Touches only the cells involved. */
  replaceSource(source: string, obstacles: readonly Obstacle[]): void;
  removeSource(source: string): void;
  hasSource(source: string): boolean;
  sourceObstacles(source: string): readonly IndexedObstacle[];
  /** Obstacles whose plan bounds overlap `bounds` and whose vertical extent overlaps [yLow, yHigh]. */
  query(bounds: Aabb2, yLow?: number, yHigh?: number): IndexedObstacle[];
  stats(): ObstacleIndexStats;
}

export const OBSTACLE_CELL_M = 16;
const OFFSET = 1 << 15;

const cellKey = (col: number, row: number) => (col + OFFSET) * 65536 + (row + OFFSET);

interface Entry {
  obstacle: IndexedObstacle;
  stamp: number;
  keys: number[];
}

export function createObstacleIndex(cellM = OBSTACLE_CELL_M): ObstacleIndex {
  const cells = new Map<number, Entry[]>();
  const bySource = new Map<string, Entry[]>();
  let stamp = 0, queries = 0, tested = 0, count = 0;

  const insert = (obstacle: Obstacle): Entry => {
    const bounds = shapeBounds(obstacle.shape);
    const entry: Entry = { obstacle: { ...obstacle, bounds }, stamp: 0, keys: [] };
    const c0 = Math.floor(bounds.minX / cellM), c1 = Math.floor(bounds.maxX / cellM);
    const r0 = Math.floor(bounds.minZ / cellM), r1 = Math.floor(bounds.maxZ / cellM);
    for (let c = c0; c <= c1; c++) {
      for (let r = r0; r <= r1; r++) {
        const key = cellKey(c, r);
        const list = cells.get(key);
        if (list) list.push(entry);
        else cells.set(key, [entry]);
        entry.keys.push(key);
      }
    }
    count++;
    return entry;
  };

  const remove = (entry: Entry) => {
    for (const key of entry.keys) {
      const list = cells.get(key);
      if (!list) continue;
      const i = list.indexOf(entry);
      if (i >= 0) list.splice(i, 1);
      if (list.length === 0) cells.delete(key);
    }
    count--;
  };

  const removeSource = (source: string) => {
    const entries = bySource.get(source);
    if (!entries) return;
    entries.forEach(remove);
    bySource.delete(source);
  };

  return {
    replaceSource(source, obstacles) {
      removeSource(source);
      if (obstacles.length) bySource.set(source, obstacles.map(insert));
    },
    removeSource,
    hasSource: (source) => bySource.has(source),
    sourceObstacles: (source) => (bySource.get(source) ?? []).map((e) => e.obstacle),
    query(bounds, yLow = -Infinity, yHigh = Infinity) {
      queries++;
      stamp++;
      const out: IndexedObstacle[] = [];
      const c0 = Math.floor(bounds.minX / cellM), c1 = Math.floor(bounds.maxX / cellM);
      const r0 = Math.floor(bounds.minZ / cellM), r1 = Math.floor(bounds.maxZ / cellM);
      for (let c = c0; c <= c1; c++) {
        for (let r = r0; r <= r1; r++) {
          const list = cells.get(cellKey(c, r));
          if (!list) continue;
          for (const entry of list) {
            if (entry.stamp === stamp) continue;
            entry.stamp = stamp;
            tested++;
            const o = entry.obstacle;
            if (o.yMax < yLow || o.yMin > yHigh) continue;
            const b = o.bounds;
            if (b.maxX < bounds.minX || b.minX > bounds.maxX || b.maxZ < bounds.minZ || b.minZ > bounds.maxZ) continue;
            out.push(o);
          }
        }
      }
      return out;
    },
    stats: () => ({ sources: bySource.size, obstacles: count, cells: cells.size, queries, tested }),
  };
}

export { aabbOf };
