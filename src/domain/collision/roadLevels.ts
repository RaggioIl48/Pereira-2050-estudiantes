import type { StreetSurface } from "../geometry/gradeProfile";
import { ROAD_SURFACE_OFFSET_M } from "../geometry/roadMesh";
import type { RoadSurface } from "../geometry/roadSurface";
import type { GroundFn } from "../terrain";
import type { Road, Vec2 } from "../types";
import { closestOnSegment } from "./shapes";

// The carriageway height of ONE road at a point, with no guessing between levels: a bridge answers with
// its deck, a graded street with its profile, an ordinary street with its level profile. Whoever knows
// which road it is on (traffic, the graph validator, the debug overlay) asks this instead of "the
// surface nearest to my last height", which is ambiguous wherever two levels overlap.

export interface RoadLevelInputs {
  roads: readonly Road[];
  decks: ReadonlyMap<string, number>;
  groundAt: GroundFn;
  streets?: Pick<StreetSurface, "profiles" | "profileHeightAt"> | null;
  levelled?: Pick<RoadSurface, "profileOf">;
}

export interface RoadLevels {
  /** Height of `roadId`'s carriageway at the point of its centre line closest to (x, z). */
  heightOnRoad(roadId: string, x: number, z: number): number | undefined;
  /** Closest point of the road's centre line, its station and distance. */
  locate(roadId: string, x: number, z: number): { x: number; z: number; station: number; distance: number } | undefined;
}

export function createRoadLevels({ roads, decks, groundAt, streets, levelled }: RoadLevelInputs): RoadLevels {
  const byId = new Map(roads.map((road) => [road.id, road]));

  const locateOnNodes = (road: Road, x: number, z: number) => {
    let best: { x: number; z: number; station: number; distance: number; i: number; t: number } | undefined;
    let station = 0;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const c = closestOnSegment(x, z, a, b);
      const distance = Math.hypot(x - c.x, z - c.z);
      if (!best || distance < best.distance) best = { x: c.x, z: c.z, station: station + length * c.t, distance, i, t: c.t };
      station += length;
    }
    return best;
  };

  const levelHeight = (road: Road, x: number, z: number): number | undefined => {
    const profile = levelled?.profileOf(road);
    if (!profile || profile.samples.length < 2) return undefined;
    let best = Infinity, height: number | undefined;
    for (let i = 1; i < profile.samples.length; i++) {
      const a: Vec2 = profile.samples[i - 1], b: Vec2 = profile.samples[i];
      const c = closestOnSegment(x, z, a, b);
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < best) {
        best = d;
        height = profile.heights[i - 1] + (profile.heights[i] - profile.heights[i - 1]) * c.t;
      }
    }
    return height;
  };

  return {
    locate(roadId, x, z) {
      const road = byId.get(roadId);
      const at = road && locateOnNodes(road, x, z);
      return at && { x: at.x, z: at.z, station: at.station, distance: at.distance };
    },
    heightOnRoad(roadId, x, z) {
      const road = byId.get(roadId);
      if (!road || road.nodes.length < 2) return undefined;
      if (road.bridge) {
        const at = locateOnNodes(road, x, z)!;
        const a = road.nodes[at.i - 1], b = road.nodes[at.i];
        const deckA = decks.get(a.id) ?? groundAt(a.position.x, a.position.z);
        const deckB = decks.get(b.id) ?? groundAt(b.position.x, b.position.z);
        return deckA + (deckB - deckA) * at.t;
      }
      if (streets?.profiles.has(road.id)) {
        const at = locateOnNodes(road, x, z)!;
        const graded = streets.profileHeightAt(road.id, at.x, at.z);
        if (graded !== undefined) return graded;
      }
      return levelHeight(road, x, z) ?? groundAt(x, z) + ROAD_SURFACE_OFFSET_M;
    },
  };
}
