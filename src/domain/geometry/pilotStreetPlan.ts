import type { Junction, Road, Vec2 } from "../types";
import corridor from "../world/circunvalar.json";
import { CIRCUNVALAR_CONTINUATION } from "../world/circunvalarContinuation";
import type { StreetSurface } from "./gradeProfile";
import type { RoadMeshPilot } from "./roadMesh";

export interface PilotArm {
  road: Road;
  position: Vec2;
  outgoing: Vec2;
  atStart: boolean;
}

export interface PilotJunction {
  position: Vec2;
  arms: PilotArm[];
}

export interface PilotStreetPlan {
  roads: ReadonlySet<string>;
  approaches: ReadonlySet<string>;
  junctions: readonly PilotJunction[];
}

export function buildPilotStreetPlan(
  roads: readonly Road[], junctions: readonly Junction[], streets?: StreetSurface,
): PilotStreetPlan | undefined {
  const byId = new Map(roads.map((road) => [road.id, road]));
  const corridorIds = [...corridor.roads.map(({ id }) => id), ...CIRCUNVALAR_CONTINUATION.segments.map(({ roadId }) => roadId)];
  const pilot = new Set(corridorIds.filter((id) => {
    const road = byId.get(id);
    return road && !road.bridge && !road.tunnel && streets?.profiles.has(id);
  }));
  if (!pilot.size) return undefined;
  const connected: PilotJunction[] = [];
  const approaches = new Set<string>();
  for (const junction of junctions) {
    if (!junction.members.some(({ roadId }) => pilot.has(roadId))) continue;
    const arms = junction.members.flatMap(({ roadId, nodeId }) => {
      const road = byId.get(roadId);
      if (!road || road.bridge || road.tunnel || road.nodes.length < 2) return [];
      const index = road.nodes.findIndex(({ id }) => id === nodeId);
      if (index < 0) return [];
      const position = road.nodes[index].position;
      const neighbors = [road.nodes[index - 1], road.nodes[index + 1]];
      return neighbors.flatMap((neighbor, direction) => {
        if (!neighbor) return [];
        const dx = neighbor.position.x - position.x, dz = neighbor.position.z - position.z;
        const length = Math.hypot(dx, dz);
        return length > 0.01 ? [{ road, position, outgoing: { x: dx / length, z: dz / length }, atStart: direction === 1 }] : [];
      });
    });
    if (arms.length < 2) continue;
    for (const { road } of arms) if (!pilot.has(road.id)) approaches.add(road.id);
    connected.push({ position: arms[0].position, arms });
  }
  return { roads: pilot, approaches, junctions: connected };
}

/**
 * The pilot plan as the road mesh uses it, plus graded streets drawn with the ordinary finish whose
 * connecting streets are clipped to their carriageway like the pilot's approaches. Only the listed
 * streets that have a graded profile take part; without any, the pilot plan is returned unchanged.
 */
export function withClippedStreets(
  pilot: RoadMeshPilot | undefined, roads: readonly Road[], junctions: readonly Junction[], ids: readonly string[],
  streets?: StreetSurface,
): RoadMeshPilot | undefined {
  const graded = new Set(ids.filter((id) => streets?.profiles.has(id) && !pilot?.roads.has(id)));
  if (!graded.size) return pilot;
  const byId = new Map(roads.map((road) => [road.id, road]));
  const approaches = new Set(pilot?.approaches ?? []);
  for (const junction of junctions) {
    if (!junction.members.some(({ roadId }) => graded.has(roadId))) continue;
    for (const { roadId } of junction.members) {
      const road = byId.get(roadId);
      if (road && !road.bridge && !road.tunnel && !graded.has(roadId) && !pilot?.roads.has(roadId)) approaches.add(roadId);
    }
  }
  return { roads: pilot?.roads ?? new Set(), approaches, graded };
}
