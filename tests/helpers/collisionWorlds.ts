import { buildCollisionWorld } from "../../src/domain/collision/collisionWorld";
import type { GroundFn } from "../../src/domain/terrain";
import type { Building, Junction, Road, RoadNode, Vec2 } from "../../src/domain/types";
import { createWalkWorld } from "../../src/domain/walk";

// Small synthetic worlds for the collision tests: everything is project data, like the city.

export const box = (id: string, x: number, z: number, width: number, depth: number, height = 10, rotationDeg = 0): Building => ({
  id, type: "residencial", position: { x, z }, rotationDeg, width, depth, height,
});

let nodeCount = 0;
export function road(id: string, points: Vec2[], extra: Partial<Road> = {}): Road {
  const nodes: RoadNode[] = points.map((position, i) => ({ id: `${id}_n${i}_${nodeCount++}`, position }));
  return { id, type: "avenida", width: 8, nodes, ...extra };
}

export interface SyntheticWorld {
  groundAt?: GroundFn;
  buildings?: Building[];
  roads?: Road[];
  junctions?: Junction[];
  decks?: Map<string, number>;
}

export const collisionWorld = ({ groundAt = () => 0, buildings = [], roads = [], junctions = [], decks = new Map() }: SyntheticWorld) =>
  buildCollisionWorld({ buildings, roads, junctions, decks, groundAt });

export const walkWorld = ({ groundAt = () => 0, buildings = [], roads = [], junctions = [], decks = new Map() }: SyntheticWorld) =>
  createWalkWorld(buildings, roads, decks, groundAt, undefined, undefined, undefined, { junctions });

/** Deck heights rising linearly along a bridge from `from` to `to`. */
export function rampDecks(bridge: Road, from: number, to: number, decks = new Map<string, number>()): Map<string, number> {
  bridge.nodes.forEach((n, i) => decks.set(n.id, from + ((to - from) * i) / (bridge.nodes.length - 1)));
  return decks;
}
