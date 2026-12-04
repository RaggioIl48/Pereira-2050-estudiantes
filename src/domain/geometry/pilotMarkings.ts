import type { GroundFn } from "../terrain";
import { CIRCUNVALAR_CONTINUATION } from "../world/circunvalarContinuation";
import type { DecalId, StreetKitManifest } from "../world/streetKit";
import type { RoadProfile, StreetSurface } from "./gradeProfile";
import type { PilotArm, PilotStreetPlan } from "./pilotStreetPlan";
import { projectOntoSurfaceTriangle, subtractSurfaceTriangle, type SurfacePoint } from "./pilotPavement";
import { buildRoadMesh } from "./roadMesh";
import type { StreetPatch } from "./pilotSidewalks";
import type { RoadSurface } from "./roadSurface";

export interface PilotMarkings {
  patches: ReadonlyMap<DecalId, StreetPatch>;
  crossings: number;
}

const LANE = "decal_linea_carril_blanca_discontinua";
const ZEBRA = "decal_paso_cebra";
const DIVIDER = "decal_linea_doble_amarilla";
const OFFSET_M = 0.008;

function strip(
  patch: StreetPatch, profile: Pick<RoadProfile, "samples" | "stations" | "heights">,
  start: number, end: number, left: number, right: number,
  uEnd: number, vAt: (station: number) => number,
) {
  const { samples, stations, heights } = profile;
  for (let i = 1; i < stations.length; i++) {
    const from = Math.max(start, stations[i - 1]), to = Math.min(end, stations[i]);
    if (to <= from || !Number.isFinite(heights[i - 1]) || !Number.isFinite(heights[i])) continue;
    const a = samples[i - 1], b = samples[i], length = stations[i] - stations[i - 1];
    const vertex = (station: number, offset: number, u: number) => {
      const t = (station - stations[i - 1]) / length;
      const x = a.x + (b.x - a.x) * t + (a.nx + (b.nx - a.nx) * t) * offset;
      const z = a.z + (b.z - a.z) * t + (a.nz + (b.nz - a.nz) * t) * offset;
      patch.positions.push(x, heights[i - 1] + (heights[i] - heights[i - 1]) * t + OFFSET_M, z);
      patch.uvs.push(u, vAt(station));
    };
    vertex(from, left, 0);
    vertex(from, right, uEnd);
    vertex(to, left, 0);
    vertex(from, right, uEnd);
    vertex(to, right, uEnd);
    vertex(to, left, 0);
  }
}

function crossingClearance(arm: PilotArm, arms: readonly PilotArm[]): number {
  return Math.max(2.5, ...arms.map((other) => {
    const sine = Math.abs(arm.outgoing.x * other.outgoing.z - arm.outgoing.z * other.outgoing.x);
    return sine > 0.4 ? other.road.width / 2 / sine : 0;
  })) + 0.6;
}

function appendOutsideCrossing(
  target: StreetPatch, side: StreetPatch, avenue: StreetPatch, mesh: ReturnType<typeof buildRoadMesh>,
) {
  function triangleAt(positions: number[], offset: number): [SurfacePoint, SurfacePoint, SurfacePoint] {
    const pointAt = (i: number) => ({ x: positions[i], y: positions[i + 1], z: positions[i + 2] });
    return [pointAt(offset), pointAt(offset + 3), pointAt(offset + 6)];
  }

  const cuts = Array.from({ length: avenue.positions.length / 9 }, (_, i) => triangleAt(avenue.positions, i * 9));
  const pavement = mesh.materialGroups.flatMap(({ kind, start, count }) => {
    if (kind !== "pavement" && kind !== "pilotPavement") return [];
    const pointAt = (i: number) => {
      const offset = mesh.indices[i] * 3;
      return { x: mesh.positions[offset], y: mesh.positions[offset + 1], z: mesh.positions[offset + 2] };
    };
    return Array.from({ length: count / 3 }, (_, i): [SurfacePoint, SurfacePoint, SurfacePoint] => {
      const offset = start + i * 3;
      return [pointAt(offset), pointAt(offset + 1), pointAt(offset + 2)];
    });
  });
  for (let offset = 0; offset < side.positions.length; offset += 9) {
    const [a, b, c] = triangleAt(side.positions, offset);
    const det = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (Math.abs(det) < 1e-7) continue;
    const uv = offset / 3 * 2;
    const write = ({ x, y, z }: SurfacePoint) => {
      const v = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / det;
      const w = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / det;
      const at = (axis: number) => side.uvs[uv + axis] * (1 - v - w)
        + side.uvs[uv + 2 + axis] * v + side.uvs[uv + 4 + axis] * w;
      target.positions.push(x, y + OFFSET_M, z);
      target.uvs.push(at(0), at(1));
    };
    let pieces = [[a, b, c]];
    for (const cut of cuts) pieces = pieces.flatMap((piece) => subtractSurfaceTriangle(piece, cut));
    for (const piece of pieces) {
      for (const triangle of pavement) {
        const [first, ...rest] = projectOntoSurfaceTriangle(piece, triangle);
        for (let i = 1; i < rest.length; i++) {
          write(first);
          write(rest[i - 1]);
          write(rest[i]);
        }
      }
    }
  }
}

export function buildPilotMarkings(
  plan: PilotStreetPlan, streets: StreetSurface, manifest: StreetKitManifest, levelled?: RoadSurface, groundAt?: GroundFn,
): PilotMarkings {
  const decal = (id: DecalId) => manifest.decals.find((entry) => entry.id === id)!.dimensionsM;
  const lane: StreetPatch = { positions: [], uvs: [] }, zebra: StreetPatch = { positions: [], uvs: [] };
  const continuation = CIRCUNVALAR_CONTINUATION;
  const interrupts = new Map<string, { start: number; end: number }>();
  for (const id of plan.roads) {
    if (!continuation.segments.some(({ roadId }) => roadId === id)) interrupts.set(id, { start: 0, end: 0 });
  }
  let crossings = 0;
  for (const { arms } of plan.junctions) {
    if (arms.length < 3) continue;
    const options: { arm: PilotArm; clear: number; profile: RoadProfile; length: number }[] = [];
    for (const arm of arms) {
      const cut = interrupts.get(arm.road.id);
      const profile = cut && streets.profiles.get(arm.road.id);
      if (!cut || !profile) continue;
      const length = profile.stations[profile.stations.length - 1];
      const clear = crossingClearance(arm, arms);
      cut[arm.atStart ? "start" : "end"] = clear;
      if (length >= clear + decal(ZEBRA).length + 2) options.push({ arm, clear, profile, length });
    }
    const chosen = options.find(({ arm }) => arm.atStart) ?? options[0];
    if (!chosen) continue;
    const { arm, clear, profile, length } = chosen;
    const dimensions = decal(ZEBRA);
    const start = arm.atStart ? clear : length - clear - dimensions.length;
    const end = start + dimensions.length;
    const width = profile.section.left + profile.section.right;
    strip(zebra, profile, start, end, -profile.section.left, profile.section.right,
      width / dimensions.width, (s) => (s - start) / dimensions.length);
    interrupts.get(arm.road.id)![arm.atStart ? "start" : "end"] += dimensions.length + 1;
    crossings++;
  }
  let routeStation = 0;
  for (const id of plan.roads) {
    const profile = streets.profiles.get(id);
    const interrupt = interrupts.get(id);
    if (!profile || !interrupt) continue;
    const length = profile.stations[profile.stations.length - 1];
    const { start, end } = interrupt;
    const width = profile.section.left + profile.section.right;
    const lanes = Math.max(1, Math.round(width / 3.5));
    const dimensions = decal(LANE);
    for (let i = 1; i < lanes; i++) {
      const offset = -profile.section.left + i * width / lanes;
      strip(lane, profile, start, length - end, offset - dimensions.width / 2,
        offset + dimensions.width / 2, 1, (s) => (s + routeStation) / dimensions.length);
    }
    routeStation += length;
  }
  const patches = new Map<DecalId, StreetPatch>([[LANE, lane], [ZEBRA, zebra]]);
  const divider: StreetPatch = { positions: [], uvs: [] };
  const stationAt = (samples: RoadProfile["samples"], stations: ArrayLike<number>, x: number, z: number) => {
    const index = samples.findIndex((sample) => Math.hypot(sample.x - x, sample.z - z) < 0.001);
    return index < 0 ? undefined : stations[index];
  };
  for (const segment of continuation.segments) {
    const profile = plan.roads.has(segment.roadId) && streets.profiles.get(segment.roadId);
    if (!profile) continue;
    patches.set(DIVIDER, divider);
    const breaks: { start: number; end: number }[] = [];
    for (const { position, arms } of plan.junctions) {
      if (arms.length < 3) continue;
      const arm = arms.find(({ road }) => road.id === segment.roadId);
      if (!arm) continue;
      const station = stationAt(profile.samples, profile.stations, position.x, position.z);
      if (station === undefined) continue;
      const clear = crossingClearance(arm, arms);
      breaks.push({ start: station - clear, end: station + clear });
    }

    const zebraSize = decal(ZEBRA);
    const avenueCrossing: StreetPatch = { positions: [], uvs: [] };
    const sideCrossing: StreetPatch = { positions: [], uvs: [] };
    const crossingRoads = [];
    for (const { roadId, nodeId } of segment.crossings) {
      const road = plan.junctions.flatMap(({ arms }) => arms).find((arm) => arm.road.id === roadId)?.road;
      const node = road?.nodes.find(({ id }) => id === nodeId);
      const surface = roadId === segment.roadId ? profile : road && groundAt && levelled?.profileOf(road);
      if (!road || !node || !surface) continue;
      const station = stationAt(surface.samples, surface.stations, node.position.x, node.position.z);
      if (station === undefined) continue;
      const start = station - zebraSize.length / 2;
      const end = station + zebraSize.length / 2;
      strip(roadId === segment.roadId ? avenueCrossing : sideCrossing,
        surface, start, end, -road.width / 2, road.width / 2,
        road.width / zebraSize.width, (s) => (s - start) / zebraSize.length);
      if (roadId === segment.roadId) breaks.push({ start: start - 1, end: end + 1 });
      crossingRoads.push(road);
      crossings++;
    }

    zebra.positions.push(...avenueCrossing.positions);
    zebra.uvs.push(...avenueCrossing.uvs);
    if (sideCrossing.positions.length && groundAt) {
      // The junction cut adjusts approach heights after grading. Use those same final triangles for the paint.
      const pavement = buildRoadMesh(crossingRoads, new Map(), groundAt, false, streets, levelled, plan);
      appendOutsideCrossing(zebra, sideCrossing, avenueCrossing, pavement);
    }

    const laneSize = decal(LANE);
    const dividerSize = decal(DIVIDER);
    const streetWidth = profile.section.left + profile.section.right;
    const cycleWidth = streetWidth < 5 ? 0 : Math.min(continuation.cycleWidthM, streetWidth / 3);
    const cycleEdge = -profile.section.left + cycleWidth;
    const motorWidth = profile.section.right - cycleEdge;
    const motorLanes = Math.min(continuation.lanes, Math.max(1, Math.round(motorWidth / 3)));
    const length = profile.stations[profile.stations.length - 1];
    let from = 0;
    for (const cut of [...breaks.sort((a, b) => a.start - b.start), { start: length, end: length }]) {
      for (let i = 1; i < motorLanes; i++) {
        const offset = cycleEdge + i * motorWidth / motorLanes;
        strip(lane, profile, from, cut.start, offset - laneSize.width / 2,
          offset + laneSize.width / 2, 1, (s) => (s + routeStation) / laneSize.length);
      }
      if (cycleWidth > 0) {
        strip(divider, profile, from, cut.start, cycleEdge - dividerSize.width / 2,
          cycleEdge + dividerSize.width / 2, 1, (s) => s / dividerSize.length);
      }
      from = Math.max(from, cut.end);
    }
    routeStation += length;
  }
  return { patches, crossings };
}
