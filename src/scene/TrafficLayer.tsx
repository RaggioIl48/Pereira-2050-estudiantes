import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { buildRoadGraph, type RoadGraph } from "../domain/graph/roadGraph";
import type { Road } from "../domain/types";
import { createWalkWorld } from "../domain/walk";
import { createObstacleIndex } from "../domain/collision/obstacles";
import { createRoadLevels } from "../domain/collision/roadLevels";
import { advanceTraffic, createTraffic, vehiclePose, type TrafficState, type TrafficVehicle } from "../sim/traffic";
import { useProjectStore } from "../state/projectStore";
import { useTrafficStore } from "../state/trafficStore";
import { useWorldStore } from "../state/worldStore";
import { useBridgeDecks, useRoadSurface } from "./RoadsLayer";
import { animateVehicle, instantiateVehicle, releaseVehicle, trafficModelFor, type VehicleInstance } from "./vehicles/vehicleLibrary";
import { useVehicleTemplates } from "./vehicles/useVehicleTemplates";

// Autonomous vehicles following routes (4C), drawn with the urban vehicle library of Gemini (taxi,
// compact car, buseta and motorcycle; src/scene/vehicles/vehicleLibrary.ts). Each GLB loads once and
// every vehicle is a clone; until a model loads, or if it fails, the procedural prototype stands in.

const LANE_M = { car: 1.8, bus: 2.1 } as const;
/** Traffic follows the graph and never collides; its fallback height query needs no solids. */
const EMPTY_OBSTACLES = createObstacleIndex();
const MAX_STEP_S = 0.1;

function findStartRoad(
  graph: RoadGraph,
  roadById: ReadonlyMap<string, Road>,
  vehicle: TrafficVehicle
): Road | undefined {
  if (vehicle.route.length < 2) return undefined;
  const p0 = vehicle.route[0];
  const p1 = vehicle.route[1];
  const width = vehicle.widths?.[0];
  for (const edge of graph.edges) {
    if (width !== undefined && Math.abs(edge.width - width) > 1e-6) continue;
    const a = graph.vertices.get(edge.from);
    const b = graph.vertices.get(edge.to);
    if (!a || !b) continue;
    const forward = Math.hypot(a.x - p0.x, a.z - p0.z) < 1e-6 && Math.hypot(b.x - p1.x, b.z - p1.z) < 1e-6;
    const reverse = Math.hypot(b.x - p0.x, b.z - p0.z) < 1e-6 && Math.hypot(a.x - p1.x, a.z - p1.z) < 1e-6;
    if (forward || reverse) return roadById.get(edge.roadId);
  }
  return undefined;
}

export const TrafficLayer: React.FC = () => {
  const enabled = useTrafficStore((s) => s.enabled);
  const area = useTrafficStore((s) => s.area);
  const count = useTrafficStore((s) => s.count);
  const seed = useTrafficStore((s) => s.seed);
  const project = useProjectStore((s) => s.project);
  const groundAt = useWorldStore((s) => s.groundAt);
  const streets = useWorldStore((s) => s.streets);
  const decks = useBridgeDecks();
  const levelled = useRoadSurface();

  const graph = useMemo(() => (enabled ? buildRoadGraph(project) : null), [enabled, project.roads, project.junctions]);
  const roadById = useMemo(() => new Map(project.roads.map((road) => [road.id, road])), [project.roads]);
  // Every vehicle knows the road it is on, so it stands on that road's own carriageway: the deck of a
  // bridge, the profile of a graded street, the level of an ordinary one. Never "the nearest level".
  const levels = useMemo(() => createRoadLevels({ roads: project.roads, decks, groundAt, streets, levelled }),
    [project.roads, decks, groundAt, streets, levelled]);
  const surface = useMemo(() => createWalkWorld([], project.roads, decks, groundAt, streets ?? undefined, undefined, levelled,
    { obstacles: EMPTY_OBSTACLES }), [project.roads, decks, groundAt, streets, levelled]);
  const traffic = useRef<TrafficState | null>(null);
  const heights = useRef<number[]>([]);
  const travelled = useRef<number[]>([]);
  const group = useRef<THREE.Group>(null);
  // The traffic restarts only when its inputs change; models loading later do not reset it.
  const fleet = useMemo(() => {
    if (!graph || !area) return [];
    traffic.current = createTraffic(graph, area, count, seed);
    heights.current = [];
    travelled.current = traffic.current.vehicles.map((v) => v.s);
    return traffic.current.vehicles.map((v) => ({ id: v.id, model: trafficModelFor(v.kind, v.id) }));
  }, [graph, area, count, seed]);
  const templates = useVehicleTemplates(fleet.map((v) => v.model));
  const models = useMemo<VehicleInstance[]>(
    () => fleet.map((v) => instantiateVehicle(v.model, templates.get(v.model))), [fleet, templates]);
  // Clones share the library resources; only the procedural stand-ins own theirs.
  useEffect(() => () => models.forEach((m) => {
    releaseVehicle(m);
  }), [models]);

  const reported = useRef(0);
  useFrame((_, rawDelta) => {
    const state = traffic.current;
    if (!graph || !area || !state) return;
    const { paused, speed, report } = useTrafficStore.getState();
    const next = paused ? state : advanceTraffic(graph, state, area, Math.min(rawDelta, MAX_STEP_S) * speed);
    traffic.current = next;
    next.vehicles.forEach((v, i) => {
      const vehicle = models[i];
      if (!vehicle) return;
      const model = vehicle.object;
      // Wheels roll with the distance covered; a new trip restarts the route at 0.
      const before = travelled.current[i] ?? v.s;
      animateVehicle(vehicle, v.s >= before ? v.s - before : v.s);
      travelled.current[i] = v.s;
      const pose = vehiclePose(v, LANE_M[v.kind]);
      let previous = heights.current[i];
      if (previous === undefined) {
        const startRoad = findStartRoad(graph, roadById, v);
        previous = startRoad?.bridge
          ? (surface.deckStart(pose, startRoad.id)?.y ?? groundAt(pose.x, pose.z))
          : (streets?.heightAt(pose.x, pose.z) ?? levelled?.heightAt(pose.x, pose.z) ?? groundAt(pose.x, pose.z));
      }
      const own = pose.roadId === undefined ? undefined : levels.heightOnRoad(pose.roadId, pose.x, pose.z);
      const y = own ?? surface.surfaceHeight(pose.x, pose.z, previous);
      heights.current[i] = y;
      model.position.set(pose.x, y, pose.z);
      model.rotation.y = pose.heading;
    });
    reported.current += rawDelta;
    if (reported.current > 0.5) {
      reported.current = 0;
      report(next.seconds, next.vehicles.length);
    }
  });

  if (!enabled || models.length === 0) return null;
  return (
    <group ref={group} name="traffic-layer">
      {models.map((vehicle, i) => <primitive key={i} object={vehicle.object} dispose={null} />)}
    </group>
  );
};
