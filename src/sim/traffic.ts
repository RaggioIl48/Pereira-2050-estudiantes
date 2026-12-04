import type { GraphEdge, RoadGraph, VertexId } from "../domain/graph/roadGraph";
import type { Vec2 } from "../domain/types";
import { nextRandom, randomInt } from "./rng";

// Autonomous traffic (4C): vehicles that drive shortest routes over the road graph (F3-T6) and pick
// a new destination on arrival. Pure and deterministic: the same graph, seed and time steps give the
// same positions. No car following or traffic lights yet; oneway tags are not in the open data used.

export type TrafficKind = "car" | "bus";

export interface TrafficVehicle {
  id: string;
  kind: TrafficKind;
  /** Route as points, with the distance travelled at each one. */
  route: Vec2[];
  stations: number[];
  /** Speed on each route segment, m/s. */
  speeds: number[];
  /** Carriageway width of each route segment, m: the lane stays on it. */
  widths?: number[];
  /** Road of each route segment: its own level, never a deck above or a street below. */
  roads?: string[];
  /** Metres travelled along the route. */
  s: number;
  destination: VertexId;
}

export interface TrafficState {
  rngState: number;
  seconds: number;
  vehicles: TrafficVehicle[];
}

export interface TrafficArea {
  centre: Vec2;
  radiusM: number;
}

const SPEED_M_S: Record<string, number> = { avenida: 12.5, calle: 8.3 };
const MIN_TRIP_M = 80;
const ATTEMPTS = 6;
export const BUS_SHARE = 0.12;

export const drivable = (edge: GraphEdge) => edge.roadType !== "peatonal";

/** Vertices of the drivable network inside the area, sorted for determinism. */
export function areaVertices(graph: RoadGraph, area: TrafficArea): VertexId[] {
  return [...graph.vertices.entries()]
    .filter(([id, p]) => Math.hypot(p.x - area.centre.x, p.z - area.centre.z) <= area.radiusM
      && (graph.adjacency.get(id) ?? []).some(drivable))
    .map(([id]) => id)
    .sort();
}

/** Shortest drivable path (Dijkstra with a binary heap, stopping at the target). */
export function planRoute(graph: RoadGraph, from: VertexId, to: VertexId, maxM = 5000): { vertices: VertexId[]; edges: GraphEdge[] } | null {
  if (from === to) return null;
  const distance = new Map<VertexId, number>([[from, 0]]);
  const previous = new Map<VertexId, GraphEdge>();
  const heap: [number, VertexId][] = [[0, from]];
  const push = (item: [number, VertexId]) => {
    heap.push(item);
    for (let i = heap.length - 1; i > 0;) {
      const parent = (i - 1) >> 1;
      if (heap[parent][0] < heap[i][0] || (heap[parent][0] === heap[i][0] && heap[parent][1] <= heap[i][1])) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]];
      i = parent;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        const less = (a: number, b: number) => heap[a][0] < heap[b][0] || (heap[a][0] === heap[b][0] && heap[a][1] < heap[b][1]);
        if (l < heap.length && less(l, m)) m = l;
        if (r < heap.length && less(r, m)) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  while (heap.length > 0) {
    const [d, v] = pop();
    if (d > (distance.get(v) ?? Infinity)) continue;
    if (v === to) break;
    if (d > maxM) return null;
    const edges = [...(graph.adjacency.get(v) ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const e of edges) {
      if (!drivable(e)) continue;
      const w = e.from === v ? e.to : e.from;
      const nd = d + e.length;
      if (nd < (distance.get(w) ?? Infinity)) {
        distance.set(w, nd);
        previous.set(w, e);
        push([nd, w]);
      }
    }
  }
  if (!previous.has(to)) return null;
  const vertices: VertexId[] = [to];
  const edges: GraphEdge[] = [];
  for (let v = to; v !== from;) {
    const e = previous.get(v)!;
    edges.unshift(e);
    v = e.from === v ? e.to : e.from;
    vertices.unshift(v);
  }
  return { vertices, edges };
}

function routeTo(graph: RoadGraph, from: VertexId, candidates: readonly VertexId[], rngState: number) {
  let state = rngState;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const pick = randomInt(state, 0, candidates.length - 1);
    state = pick.rngState;
    const to = candidates[pick.value];
    const route = planRoute(graph, from, to);
    if (!route) continue;
    const route2 = route.vertices.map((v) => graph.vertices.get(v)!);
    const stations = [0];
    for (let i = 1; i < route2.length; i++) stations.push(stations[i - 1] + route.edges[i - 1].length);
    if (stations[stations.length - 1] < MIN_TRIP_M) continue;
    return {
      rngState: state, route: route2, stations, speeds: route.edges.map((e) => SPEED_M_S[e.roadType] ?? 8.3),
      widths: route.edges.map((e) => e.width), roads: route.edges.map((e) => e.roadId), destination: to,
    };
  }
  return { rngState: state, route: null };
}

/** `count` vehicles parked at random vertices of the area, each with a first trip. */
export function createTraffic(graph: RoadGraph, area: TrafficArea, count: number, seed: number): TrafficState {
  const candidates = areaVertices(graph, area);
  let rngState = seed | 0;
  const vehicles: TrafficVehicle[] = [];
  if (candidates.length < 2) return { rngState, seconds: 0, vehicles };
  for (let i = 0; vehicles.length < count && i < count * 3; i++) {
    const start = randomInt(rngState, 0, candidates.length - 1);
    const kind = nextRandom(start.rngState);
    const trip = routeTo(graph, candidates[start.value], candidates, kind.rngState);
    rngState = trip.rngState;
    if (!trip.route) continue;
    vehicles.push({
      id: `veh_${vehicles.length}`, kind: kind.value < BUS_SHARE ? "bus" : "car",
      route: trip.route, stations: trip.stations, speeds: trip.speeds, widths: trip.widths, roads: trip.roads, s: 0, destination: trip.destination,
    });
  }
  return { rngState, seconds: 0, vehicles };
}

/** Advances every vehicle `dt` seconds along its route; on arrival it starts a new trip from there. */
export function advanceTraffic(graph: RoadGraph, state: TrafficState, area: TrafficArea, dt: number): TrafficState {
  let rngState = state.rngState;
  let candidates: VertexId[] | undefined;
  const vehicles = state.vehicles.map((v) => {
    let s = v.s;
    let left = dt;
    // Constant speed per segment: walk through the segments the step crosses.
    while (left > 0) {
      const i = segmentAt(v, s);
      const end = v.stations[i + 1];
      const step = Math.min(left * v.speeds[i], end - s);
      s += step;
      left -= step / v.speeds[i];
      if (s >= v.stations[v.stations.length - 1] - 1e-9) break;
    }
    if (s < v.stations[v.stations.length - 1] - 1e-9) return { ...v, s };
    candidates ??= areaVertices(graph, area);
    const trip = routeTo(graph, v.destination, candidates, rngState);
    rngState = trip.rngState;
    if (!trip.route) return { ...v, s: v.stations[v.stations.length - 1] };
    return { ...v, route: trip.route, stations: trip.stations, speeds: trip.speeds, widths: trip.widths, roads: trip.roads, s: 0, destination: trip.destination };
  });
  return { rngState, seconds: state.seconds + dt, vehicles };
}

function segmentAt(v: TrafficVehicle, s: number): number {
  let i = 0;
  while (i < v.stations.length - 2 && v.stations[i + 1] <= s) i++;
  return i;
}

/**
 * Position on the right-hand lane and heading (radians about +Y, 0 = +Z) of a vehicle. The lane centre
 * is `laneOffsetM` from the axis, at most a quarter of the segment's width, so it stays on the pavement.
 */
export function vehiclePose(v: TrafficVehicle, laneOffsetM: number): { x: number; z: number; heading: number; roadId?: string } {
  const i = segmentAt(v, v.s);
  const roadId = v.roads?.[i];
  laneOffsetM = Math.min(laneOffsetM, (v.widths?.[i] ?? Infinity) / 4);
  const a = v.route[i], b = v.route[i + 1];
  const length = v.stations[i + 1] - v.stations[i] || 1;
  const t = Math.max(0, Math.min(1, (v.s - v.stations[i]) / length));
  const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
  // x east, z south: the right of the direction of travel is (−dz, dx).
  const pose = { x: a.x + (b.x - a.x) * t - dz * laneOffsetM, z: a.z + (b.z - a.z) * t + dx * laneOffsetM, heading: Math.atan2(dx, dz) };
  return roadId === undefined ? pose : { ...pose, roadId };
}
