import { Road, RoadType, Vec2 } from "../types";
import { GroundFn } from "../terrain";
import { isMainViaductWay, viaductTraffic } from "./viaduct";
import type { StreetSurface } from "./gradeProfile";
import type { RoadSurface } from "./roadSurface";
import type { JunctionPavement } from "./junctionPavement";
import { resolvePilotPavement, type PavementFace } from "./pilotPavement";

const SAMPLE_STEP_M = 5;
const EMBANKMENT_COLOR: [number, number, number] = [0.43, 0.46, 0.31];

/** Vertex columns across a carriageway: the centre and interior ground samples, not just the edges. */
export function roadColumns(width: number): number {
  return Math.max(2, 2 * Math.ceil(width / 6));
}
const MIN_NODE_DISTANCE_M = 0.01;
const MAX_MITER = 2;
export const ROAD_SURFACE_OFFSET_M = 0.25;
/** Height of the parapet drawn along a deck's edges. */
export const DECK_PARAPET_HEIGHT_M = 0.94;
/** Bridges whose deck is drawn with a parapet along both edges (the solid follows this rule too). */
export const hasDeckParapet = (road: Road) => isMainViaductWay(road);

const ROAD_COLORS: Record<RoadType, [number, number, number]> = {
  avenida: [0.27, 0.28, 0.31],
  calle: [0.36, 0.37, 0.4],
  peatonal: [0.72, 0.68, 0.6],
};

export type RoadMaterialKind = "pavement" | "junctionPavement" | "pilotPavement" | "fascia" | "parapet" | "embankment";

export interface RoadMeshArrays {
  materialGroups: { kind: RoadMaterialKind; start: number; count: number }[];
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}

export interface RoadMeshPilot {
  roads: ReadonlySet<string>;
  approaches: ReadonlySet<string>;
  /** Graded streets with the ordinary finish whose approaches are clipped to them like the pilot's. */
  graded?: ReadonlySet<string>;
}

interface Sample {
  x: number;
  z: number;
  nx: number;
  nz: number;
  deck: number | null;
}

/**
 * Road surfaces as one mesh: ordinary roads follow the ground, bridges hold their deck height and
 * graded streets follow their shared profile.
 */
export function buildRoadMesh(
  roads: readonly Road[],
  decks: ReadonlyMap<string, number>,
  groundAt: GroundFn,
  details = false,
  streets?: StreetSurface,
  levelled?: RoadSurface,
  pilot?: RoadMeshPilot,
  junctionPavement?: JunctionPavement,
): RoadMeshArrays {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const fascia: number[] = [];
  const parapet: number[] = [];
  const embankment: number[] = [];
  const crossings: number[] = [];
  const activeJunctions = junctionPavement?.junctions.filter(({ arms }) =>
    arms.every((arm) => roads.some(({ id }) => id === arm.roadId))) ?? [];
  const joinedRoads = new Set(activeJunctions.flatMap(({ arms }) => arms.map(({ roadId }) => roadId)));
  const faces = new Map<number, PavementFace>();
  const register = (roadId: string, start: number, kind: PavementFace["kind"]) => {
    for (let offset = start; offset < indices.length; offset += 3) faces.set(offset, { roadId, start: offset, kind });
  };

  for (const road of roads) {
    const samples = sampleRoad(road, decks);
    const inPilot = !road.bridge && !road.tunnel && (pilot?.roads.has(road.id) ?? false);
    const inGraded = !road.bridge && !road.tunnel && !inPilot && (pilot?.graded?.has(road.id) ?? false);
    const approach = !road.bridge && !road.tunnel && !inGraded && (pilot?.approaches.has(road.id) ?? false);
    const startPavement = indices.length;
    if (samples.length < 2) continue;
    const profile = road.bridge ? undefined : streets?.profiles.get(road.id);
    const graded = profile && profile.heights.length === samples.length ? profile.heights : undefined;
    const section = graded ? profile!.section : undefined;
    // Ordinary streets: a level carriageway on their own profile, with embankments down to the terrain.
    const levelProfile = graded ? undefined : levelled?.profileOf(road);
    const level = levelProfile && levelProfile.heights.length === samples.length ? levelProfile : undefined;
    // Inside the graded stretch the pavement follows the shared profile and spans the carriageway of
    // its section; elsewhere, and while a drag leaves the profile stale, the road follows the terrain.
    const onProfile = (i: number) => graded !== undefined && !Number.isNaN(graded[i]);
    const surfaceY = (s: Sample, i: number, x: number, z: number) =>
      s.deck ?? (onProfile(i) ? graded![i] : level ? level.heights[i] : groundAt(x, z) + ROAD_SURFACE_OFFSET_M);
    const half = road.width / 2;
    const bandOf = (i: number): [number, number] => (onProfile(i) ? [-section!.left, section!.right] : [-half, half]);
    const [r, g, b] = ROAD_COLORS[road.type];
    const first = positions.length / 3;
    // Include the centre and interior ground samples, not just the two edges.
    // Bridges remain a light, flat deck with unchanged endpoint heights.
    const across = road.bridge ? 1 : roadColumns(road.width);
    const rowSize = across + 1;
    const trim = joinedRoads.has(road.id) ? junctionPavement?.trims.get(road.id) : undefined;
    const keepPair = (i: number) => i > (trim?.start ?? 0) && i <= (trim?.end ?? samples.length - 1);
    samples.forEach((s, i) => {
      const [lo, hi] = bandOf(i);
      for (let col = 0; col <= across; col++) {
        const offset = lo + (hi - lo) * col / across;
        const x = s.x + s.nx * offset;
        const z = s.z + s.nz * offset;
        positions.push(x, surfaceY(s, i, x, z), z);
        colors.push(r, g, b);
      }
      if (keepPair(i)) {
        for (let col = 0; col < across; col++) {
          const a = first + (i - 1) * rowSize + col;
          indices.push(a, a + 1, a + rowSize, a + 1, a + rowSize + 1, a + rowSize);
        }
      }
    });
    if (inPilot || inGraded || approach) register(road.id, startPavement, inPilot ? "pilot" : inGraded ? "graded" : "approach");
    if (level) {
      // Embankments: from each carriageway edge down to the terrain, sloping outward. None around a
      // junction, where they would cross the other carriageway.
      const atJunction = (i: number) => level.junctionStops?.some((j) => Math.abs(level.stations[i] - j.station) < j.radius) ?? false;
      for (const side of [-1, 1]) {
        const start = positions.length / 3;
        samples.forEach((s, i) => {
          const run = side < 0 ? level.runLeft[i] : level.runRight[i];
          const ex = s.x + s.nx * side * half, ez = s.z + s.nz * side * half;
          const ox = s.x + s.nx * side * (half + run), oz = s.z + s.nz * side * (half + run);
          positions.push(ex, level.heights[i], ez, ox, groundAt(ox, oz) - 0.05, oz);
          colors.push(...EMBANKMENT_COLOR, ...EMBANKMENT_COLOR);
          if (keepPair(i) && !atJunction(i - 1) && !atJunction(i)) {
            const a = start + (i - 1) * 2;
            embankment.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        });
      }
    }
    if (details && !inPilot) {
      const startPaint = indices.length;
      const sourcedLanes = viaductTraffic(road)?.lanes === 2;
      const stripe = (ia: number, ib: number, offset: number, width: number, color: number[]) => {
        const start = positions.length / 3;
        for (const i of [ia, ib]) {
          const s = samples[i];
          for (const side of [-1, 1]) {
            const x = s.x + s.nx * (offset + side * width / 2);
            const z = s.z + s.nz * (offset + side * width / 2);
            positions.push(x, surfaceY(s, i, x, z) + 0.035, z);
            colors.push(...color);
          }
        }
        indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
      };
      // The parapet drawn here is the one collisions build (collision/cityObstacles).
      if (hasDeckParapet(road) && samples.every((s) => s.deck !== null)) {
        const band = (destination: number[], profile: number[][], color: number[]) => {
          const start = positions.length / 3;
          const stride = profile.length;
          for (const s of samples) {
            for (const [side, lift] of profile) {
              positions.push(s.x + side * half * s.nx, s.deck! + lift, s.z + side * half * s.nz);
              colors.push(...color);
            }
          }
          for (let i = 1; i < samples.length; i++) {
            for (let col = 0; col < stride - 1; col++) {
              const a = start + (i - 1) * stride + col;
              destination.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
            }
          }
        };
        band(fascia, [[-1, 0], [-1, -1.6], [1, -1.6], [1, 0]], [0.58, 0.075, 0.055]);
        band(parapet, [[-1, DECK_PARAPET_HEIGHT_M], [-1, 0]], [0.69, 0.71, 0.70]);
        band(parapet, [[1, 0], [1, DECK_PARAPET_HEIGHT_M]], [0.69, 0.71, 0.70]);
      }
      for (let i = 1; i < samples.length; i++) {
        if (!keepPair(i)) continue;
        const sectioned = onProfile(i - 1) && onProfile(i);
        const [lo, hi] = bandOf(i);
        for (const side of [-1, 1]) {
          // A kerb, not a painted line, marks the edge of a carriageway with a sidewalk.
          if (sectioned && (side < 0 ? section!.sidewalkLeft : section!.sidewalkRight) > 0) continue;
          stripe(i - 1, i, side < 0 ? lo + 0.3 : hi - 0.3, 0.45,
            road.type === "peatonal" ? [0.65, 0.42, 0.3] : [0.8, 0.78, 0.71]);
        }
        // The traffic lanes stay centred on the axis; a cycle lane only widens one side.
        const carriageway = sectioned ? hi - lo - Math.abs(hi + lo) : road.width;
        if (road.type !== "peatonal" && carriageway >= 5 && i > 2 && i < samples.length - 2 && i % 2 === 0) {
          stripe(i - 1, i, 0, 0.16, sourcedLanes ? [0.94, 0.94, 0.91] : [0.96, 0.81, 0.34]);
        }
        // OSM marks the cycle lane with a dashed line toward the traffic lane.
        if (sectioned && section!.bikeLine !== undefined && i % 2 === 0) {
          stripe(i - 1, i, section!.bikeLine, 0.12, [0.94, 0.94, 0.91]);
        }
      }
      if (approach) register(road.id, startPaint, "paint");
    }
  }

  for (const { roadId, y, corners } of streets?.seams ?? []) {
    const road = roads.find((entry) => entry.id === roadId);
    if (!road) continue;
    const first = positions.length / 3;
    for (const point of corners) {
      positions.push(point.x, y, point.z);
      colors.push(...ROAD_COLORS[road.type]);
    }
    const start = indices.length;
    indices.push(first, first + 1, first + 2);
    // Seams take part in clipping like the pavement of their street.
    if (pilot?.roads.has(roadId)) register(roadId, start, "pilot");
    else if (!road.bridge && !road.tunnel && pilot?.graded?.has(roadId)) register(roadId, start, "graded");
    else if (!road.bridge && !road.tunnel && pilot?.approaches.has(roadId)) register(roadId, start, "approach");
  }

  // Resolve the existing corridor first so its split vertices retain their original order.
  const pavement = faces.size ? resolvePilotPavement(positions, colors, indices, faces) : { ordinary: indices, pilot: [] };
  for (const junction of activeJunctions) {
    const vertices = new Map<JunctionPavement["junctions"][number]["position"], number>();
    for (const triangle of junction.triangles) {
      for (const point of triangle) {
        let vertex = vertices.get(point);
        if (vertex === undefined) {
          vertex = positions.length / 3;
          vertices.set(point, vertex);
          positions.push(point.x, point.y, point.z);
          colors.push(...ROAD_COLORS.calle);
        }
        crossings.push(vertex);
      }
    }
  }

  // One contiguous batch per finish even when the viaduct spans several editable roads.
  const sections = [["pavement", pavement.ordinary], ["pilotPavement", pavement.pilot], ["junctionPavement", crossings],
    ["fascia", fascia], ["parapet", parapet], ["embankment", embankment]] as const;
  const merged = new Uint32Array(sections.reduce((length, [, section]) => length + section.length, 0));
  const materialGroups: RoadMeshArrays["materialGroups"] = [];
  let start = 0;
  for (const [kind, section] of sections) {
    if (!section.length) continue;
    merged.set(section, start);
    materialGroups.push({ kind, start, count: section.length });
    start += section.length;
  }
  return {
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    indices: merged,
    materialGroups,
  };
}

export function sampleRoad(road: Road, decks: ReadonlyMap<string, number>): Sample[] {
  const nodes = road.nodes.filter(
    (n, i, all) =>
      i === 0 ||
      Math.hypot(n.position.x - all[i - 1].position.x, n.position.z - all[i - 1].position.z) >= MIN_NODE_DISTANCE_M
  );
  if (nodes.length < 2) return [];

  const directions: Vec2[] = [];
  for (let i = 1; i < nodes.length; i++) {
    const dx = nodes[i].position.x - nodes[i - 1].position.x;
    const dz = nodes[i].position.z - nodes[i - 1].position.z;
    const length = Math.hypot(dx, dz);
    directions.push({ x: dx / length, z: dz / length });
  }

  const normalAt = (i: number): { nx: number; nz: number } => {
    const before = directions[Math.max(0, i - 1)];
    const after = directions[Math.min(directions.length - 1, i)];
    let tx = before.x + after.x;
    let tz = before.z + after.z;
    const length = Math.hypot(tx, tz);
    if (length < 1e-6) return { nx: -after.z, nz: after.x };
    tx /= length;
    tz /= length;
    const miter = Math.min(MAX_MITER, 1 / Math.max(0.001, tx * after.x + tz * after.z));
    return { nx: -tz * miter, nz: tx * miter };
  };

  const samples: Sample[] = [];
  const bridge = road.bridge === true;
  const deckOf = (id: string) => (bridge ? (decks.get(id) ?? null) : null);
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i].position;
    const b = nodes[i + 1].position;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(length / SAMPLE_STEP_M));
    const startNormal = normalAt(i);
    const endNormal = normalAt(i + 1);
    const deckA = deckOf(nodes[i].id);
    const deckB = deckOf(nodes[i + 1].id);
    const last = i === nodes.length - 2 ? steps : steps - 1;
    for (let k = 0; k <= last; k++) {
      const t = k / steps;
      let nx = startNormal.nx + (endNormal.nx - startNormal.nx) * t;
      let nz = startNormal.nz + (endNormal.nz - startNormal.nz) * t;
      if (k > 0 && k < steps) {
        // A clamped corner may narrow locally, but must not narrow the straight run.
        const px = -directions[i].z, pz = directions[i].x;
        const correction = 1 - (nx * px + nz * pz);
        nx += px * correction;
        nz += pz * correction;
      }
      samples.push({
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        nx,
        nz,
        deck: deckA !== null && deckB !== null ? deckA + (deckB - deckA) * t : null,
      });
    }
  }
  return samples;
}
