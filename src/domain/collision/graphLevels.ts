import type { RoadGraph, VertexId } from "../graph/roadGraph";
import type { Vec2 } from "../types";
import type { RoadLevels } from "./roadLevels";

// ROAD GRAPH ⇄ LEVELS. A graph vertex says "these roads meet here"; that is only true if their
// carriageways are at the same height there. A vertex whose roads stand at different heights is a
// false connection (traffic would teleport between levels); two roads that cross at different
// heights must not share one.

/** Height difference above which roads meeting at one vertex cannot be at the same level. */
export const LEVEL_CONFLICT_M = 1.5;

export interface LevelConflict {
  vertex: VertexId;
  position: Vec2;
  /** Highest minus lowest carriageway height of the roads that meet there. */
  spreadM: number;
  heights: { roadId: string; y: number }[];
}

export function findLevelConflicts(graph: RoadGraph, levels: RoadLevels, thresholdM = LEVEL_CONFLICT_M): LevelConflict[] {
  const conflicts: LevelConflict[] = [];
  for (const [vertex, edges] of graph.adjacency) {
    const roads = [...new Set(edges.map((e) => e.roadId))];
    if (roads.length < 2) continue;
    const p = graph.vertices.get(vertex)!;
    const heights = roads.flatMap((roadId) => {
      const y = levels.heightOnRoad(roadId, p.x, p.z);
      return y === undefined || !Number.isFinite(y) ? [] : [{ roadId, y }];
    });
    if (heights.length < 2) continue;
    const spreadM = Math.max(...heights.map((h) => h.y)) - Math.min(...heights.map((h) => h.y));
    if (spreadM > thresholdM) conflicts.push({ vertex, position: p, spreadM, heights });
  }
  return conflicts.sort((a, b) => b.spreadM - a.spreadM);
}
