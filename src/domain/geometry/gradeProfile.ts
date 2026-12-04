import { heightAt, type GroundFn, type TerrainGrid } from "../terrain";
import { Junction, Road } from "../types";
import {
  DEFAULT_KERB_M, DEFAULT_SIDEWALK_M, type GradedStreet, type StreetSectionSpec,
} from "../world/streetGrades";
import { ROAD_SURFACE_OFFSET_M, sampleRoad } from "./roadMesh";
import { buildRoadSurface, levelProfile, ROAD_PROFILE, type LevelProfile } from "./roadSurface";
import { roadSeams, seamContains, type RoadSeam } from "./roadSeams";
import { boundGrade } from "./boundedGrade";
import { alignmentHeight } from "../world/verticalAlignment";
import { CIRCUNVALAR_CORRIDOR_ROAD_IDS } from "../world/circunvalarCorridor";

// One vertical profile per graded street, shared by the pavement, its marks, the editing overlays,
// the terrain next to it and the walker. Derived from the editable nodes on every change; never saved.

const WIDTH_TRANSITION_ROADS = new Set(CIRCUNVALAR_CORRIDOR_ROAD_IDS);

export type GradeSource = "terrain" | "junction" | "deck" | "reference";
export type GradeEvidence = "observed" | "derived" | "estimated";

export interface GradePoint {
  station: number;
  y: number;
  source: GradeSource;
  evidence: GradeEvidence;
  nodeId?: string;
}

type RoadSample = ReturnType<typeof sampleRoad>[number];

/**
 * Cross-section in metres along each sample's normal (+ is the right of the node order).
 * The carriageway, cycle lane included, spans −left..right; sidewalks continue outward.
 */
export interface ResolvedSection {
  left: number;
  right: number;
  /** Signed offset of the dashed line between the traffic lane and the cycle lane. */
  bikeLine?: number;
  sidewalkLeft: number;
  sidewalkRight: number;
  kerb: number;
  evidence: GradeEvidence;
  /** Whether a recorded section applies; otherwise widths are estimates from the road type. */
  recorded: boolean;
}

export interface RoadProfile {
  roadId: string;
  /** Graded stretch, in metres along the road. */
  range: readonly [number, number];
  /** The same samples the road mesh uses, so that vertex i sits at heights[i]. */
  samples: readonly RoadSample[];
  stations: Float64Array;
  /** Pavement height of each sample; NaN outside the graded stretch. */
  heights: Float64Array;
  /** The pinned heights: junctions, bridge decks and surveyed references. */
  points: readonly GradePoint[];
  /** Connected roads can meet a fixed junction after the surrounding terrain is graded. */
  fixedJunctions?: true;
  section: ResolvedSection;
  /** Level platforms around junctions, where sidewalks stop for the crossing. */
  junctionStops: readonly { station: number; radius: number }[];
}

export interface StreetSurface {
  profiles: ReadonlyMap<string, RoadProfile>;
  /** Carriageway height of a graded street at (x, z). With `nearY`, the street closest to that height wins. */
  heightAt(x: number, z: number, nearY?: number): number | undefined;
  /** Every graded carriageway over (x, z), where several overlap (the collision core's surface stack). */
  heightsAt?(x: number, z: number): number[];
  profileHeightAt(roadId: string, x: number, z: number): number | undefined;
  /** Ordinary roads with fixed connections. Only the nearby strips need terrain clearance. */
  junctionApproaches?(groundAt: GroundFn): { profile: LevelProfile; stations: readonly number[] }[];
  seams?: readonly RoadSeam[];
}

/** Terrain next to a graded street sits this far below its pavement, like the ungraded roads today. */
export const GRADED_TERRAIN_CLEARANCE_M = ROAD_SURFACE_OFFSET_M;
const SMOOTH_HALF_WINDOW_M = 20;
const CORRECTION_FADE_M = 30;
const PLATEAU_MARGIN_M = 1;
const PLATEAU_MIN_M = 5.01; // at least one 5 m mesh sample on each side of the junction
const PLATEAU_MAX_M = 9;
export const PLATEAU_BLEND_M = 20;
const FULL_BAND_M = 4;
const SHOULDER_M = 12;
const CLEARANCE_GAP_M = 0.05;
const CLEARANCE_STEP_M = 0.5;
const CLEARANCE_PASSES = 4;
const COVER_TOLERANCE_M = 0.05;
const RANGE_EPSILON_M = 0.01;

function smoothUnit(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

interface Pin {
  y: number;
  source: GradeSource;
  evidence: GradeEvidence;
  plateau: number;
}

export function resolveSection(road: Road, spec?: StreetSectionSpec): ResolvedSection {
  if (!spec) {
    const sidewalk = road.type === "peatonal" ? 0 : DEFAULT_SIDEWALK_M;
    return {
      left: road.width / 2, right: road.width / 2, sidewalkLeft: sidewalk, sidewalkRight: sidewalk,
      kerb: DEFAULT_KERB_M, evidence: "estimated", recorded: false,
    };
  }
  // An edited road width is the carriageway: the edit wins over the recorded section.
  const carriageway = Math.abs(road.width - spec.recordedWidthM) < 1e-6 ? spec.carriagewayM : road.width;
  const bikeLeft = spec.bike?.side === "left" ? spec.bike.widthM : 0;
  const bikeRight = spec.bike?.side === "right" ? spec.bike.widthM : 0;
  return {
    left: carriageway / 2 + bikeLeft,
    right: carriageway / 2 + bikeRight,
    bikeLine: spec.bike ? (spec.bike.side === "right" ? carriageway / 2 : -carriageway / 2) : undefined,
    sidewalkLeft: spec.sidewalkLeftM,
    sidewalkRight: spec.sidewalkRightM,
    kerb: spec.kerbM,
    evidence: spec.evidence,
    recorded: true,
  };
}

/**
 * A facade or plaza within this distance of the kerb gets a sidewalk all the way to it (CAP-C2): the
 * sidewalk replaces the strip of terrain between carriageway and facade.
 */
export const SIDEWALK_FACADE_REACH_M = 8;

/** Furthest a sidewalk may extend on one side: its estimate, or up to a facade within reach. */
export function sidewalkExtent(section: ResolvedSection, side: -1 | 1): number {
  const nominal = side < 0 ? section.sidewalkLeft : section.sidewalkRight;
  return nominal > 0 ? Math.max(nominal, SIDEWALK_FACADE_REACH_M) : 0;
}

/** Furthest lateral reach of the section, sidewalks included: the terrain is graded that far. */
export function sectionReach(section: ResolvedSection): number {
  return Math.max(section.left + sidewalkExtent(section, -1), section.right + sidewalkExtent(section, 1));
}

function nodeStations(road: Road): Map<string, number> {
  const stations = new Map<string, number>();
  let s = 0;
  road.nodes.forEach((node, i) => {
    if (i > 0) {
      const p = road.nodes[i - 1].position;
      s += Math.hypot(node.position.x - p.x, node.position.z - p.z);
    }
    stations.set(node.id, s);
  });
  return stations;
}

function interpolate(stations: ArrayLike<number>, values: ArrayLike<number>, s: number): number {
  const n = stations.length;
  if (s <= stations[0]) return values[0];
  if (s >= stations[n - 1]) return values[n - 1];
  let i = 1;
  while (stations[i] < s) i++;
  const t = (s - stations[i - 1]) / (stations[i] - stations[i - 1] || 1);
  return values[i - 1] + (values[i] - values[i - 1]) * t;
}

function buildProfile(road: Road, street: GradedStreet, pins: Map<string, Pin>, baseGround: GroundFn): RoadProfile | null {
  const samples = sampleRoad(road, new Map());
  if (samples.length < 2) return null;
  const n = samples.length;
  const stations = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    stations[i] = stations[i - 1] + Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z);
  }
  const byNode = nodeStations(road);
  const from = street.fromNodeId !== undefined ? byNode.get(street.fromNodeId) : 0;
  const to = street.toNodeId !== undefined ? byNode.get(street.toNodeId) : stations[n - 1];
  // A range whose nodes were deleted or reordered by an edit no longer grades anything.
  if (from === undefined || to === undefined || to - from < 1) return null;
  const inRange = (s: number) => s >= from - RANGE_EPSILON_M && s <= to + RANGE_EPSILON_M;
  const index = Array.from({ length: n }, (_, i) => i).filter((i) => inRange(stations[i]));
  if (index.length < 2) return null;
  const sub = Float64Array.from(index.map((i) => stations[i]));
  const raw = index.map((i) => baseGround(samples[i].x, samples[i].z) + ROAD_SURFACE_OFFSET_M);

  // Triangular moving average: removes the folds the 10 m grid adds, keeps block-scale hills.
  const smooth = new Float64Array(index.length);
  for (let a = 0; a < index.length; a++) {
    let sum = 0, weight = 0;
    for (let b = 0; b < index.length; b++) {
      const w = 1 - Math.abs(sub[b] - sub[a]) / SMOOTH_HALF_WINDOW_M;
      if (w <= 0) continue;
      sum += w * raw[b];
      weight += w;
    }
    smooth[a] = sum / weight;
  }
  // A designed alignment replaces the terrain where the terrain is too steep to follow.
  if (street.alignment) {
    const { points, startStation } = street.alignment;
    for (let a = 0; a < sub.length; a++) smooth[a] = alignmentHeight(points, startStation + sub[a]);
  }

  const pinned = road.nodes
    .filter((node) => pins.has(node.id) && inRange(byNode.get(node.id)!))
    .map((node) => ({ station: byNode.get(node.id)!, nodeId: node.id, ...pins.get(node.id)! }))
    .sort((a, b) => a.station - b.station);

  // Pass exactly through every pin, spreading each correction linearly to the next pin. Beyond the
  // outermost pins the correction fades out, so one junction does not lift or sink the whole street.
  if (pinned.length > 0) {
    const corrections = pinned.map((p) => p.y - interpolate(sub, smooth, p.station));
    const pinStations = pinned.map((p) => p.station);
    const first = pinStations[0], last = pinStations[pinStations.length - 1];
    for (let a = 0; a < smooth.length; a++) {
      const s = sub[a];
      const fade = s < first ? smoothUnit(1 - (first - s) / CORRECTION_FADE_M)
        : s > last ? smoothUnit(1 - (s - last) / CORRECTION_FADE_M) : 1;
      smooth[a] += interpolate(pinStations, corrections, s) * fade;
    }
    // Junctions are level platforms, so that crossing streets meet along their whole overlap. A cubic
    // Hermite leaves the platform with zero grade and joins the street with its own grade, so the
    // transition has no hump.
    for (const p of pinned) {
      if (p.plateau <= 0) continue;
      const before = Float64Array.from(smooth);
      const end = p.plateau + PLATEAU_BLEND_M;
      for (let a = 0; a < smooth.length; a++) {
        const d = Math.abs(sub[a] - p.station);
        if (d >= end) continue;
        if (d <= p.plateau) {
          smooth[a] = p.y;
          continue;
        }
        const away = Math.sign(sub[a] - p.station);
        const hEnd = interpolate(sub, before, p.station + away * end);
        const gEnd = (interpolate(sub, before, p.station + away * (end + 1))
          - interpolate(sub, before, p.station + away * (end - 1))) / 2;
        const u = (d - p.plateau) / PLATEAU_BLEND_M;
        smooth[a] = (2 * u ** 3 - 3 * u ** 2 + 1) * p.y + (3 * u ** 2 - 2 * u ** 3) * hEnd
          + (u ** 3 - u ** 2) * gEnd * PLATEAU_BLEND_M;
      }
    }
  }
  if (street.maxGrade !== undefined) boundGrade(sub, smooth, pinned, street.maxGrade);

  const heights = new Float64Array(n).fill(Number.NaN);
  index.forEach((i, a) => (heights[i] = smooth[a]));
  const points: GradePoint[] = pinned.map((p) => ({
    station: p.station, y: p.y, source: p.source, evidence: p.evidence, nodeId: p.nodeId,
  }));
  // The rest of the profile follows the smoothed terrain, or the designed alignment: an estimate until
  // there are surveyed heights.
  const rest: GradeSource = street.alignment ? "reference" : "terrain";
  index.forEach((i) => {
    if (!pinned.some((p) => Math.abs(p.station - stations[i]) < RANGE_EPSILON_M)) {
      points.push({ station: stations[i], y: heights[i], source: rest, evidence: "estimated" });
    }
  });
  points.sort((a, b) => a.station - b.station);
  return {
    roadId: road.id, range: [from, to], samples, stations, heights, points,
    ...(street.maxGrade === undefined ? {} : { fixedJunctions: true }),
    section: resolveSection(road, street.section),
    junctionStops: pinned.filter((p) => p.plateau > 0).map((p) => ({ station: p.station, radius: p.plateau })),
  };
}

interface Segment {
  roadId: string;
  a: RoadSample;
  b: RoadSample;
  ya: number; yb: number;
  left: number; right: number;
}

/**
 * Where (x, z) lies on the strip the road mesh draws between two samples: `t` along it (0..1) and the
 * offset along the samples' interpolated normals, the same mitred normals the mesh uses. Solves
 * P = A + t·D + (Na + t·E)·o exactly, so a query and the drawn pavement are the same geometry.
 */
export function locateOnSegment(a: RoadSample, b: RoadSample, x: number, z: number): { t: number; offset: number } | null {
  const px = x - a.x, pz = z - a.z;
  const dx = b.x - a.x, dz = b.z - a.z;
  const ex = b.nx - a.nx, ez = b.nz - a.nz;
  const cross = (ux: number, uz: number, vx: number, vz: number) => ux * vz - uz * vx;
  // cross(P − A − t·D, Na + t·E) = 0, a quadratic in t.
  const c0 = cross(px, pz, a.nx, a.nz);
  const c1 = cross(px, pz, ex, ez) - cross(dx, dz, a.nx, a.nz);
  const c2 = -cross(dx, dz, ex, ez);
  let t: number;
  if (Math.abs(c2) < 1e-12) {
    if (Math.abs(c1) < 1e-12) return null;
    t = -c0 / c1;
  } else {
    const discriminant = c1 * c1 - 4 * c2 * c0;
    if (discriminant < 0) return null;
    // Numerically stable roots: straight runs make c2 tiny.
    const q = -0.5 * (c1 + (c1 >= 0 ? 1 : -1) * Math.sqrt(discriminant));
    const t1 = q / c2, t2 = q !== 0 ? c0 / q : t1;
    t = Math.abs(t1 - 0.5) <= Math.abs(t2 - 0.5) ? t1 : t2;
  }
  const tolerance = COVER_TOLERANCE_M / (Math.hypot(dx, dz) || 1);
  if (t < -tolerance || t > 1 + tolerance) return null;
  t = Math.max(0, Math.min(1, t));
  const nx = a.nx + ex * t, nz = a.nz + ez * t;
  const lengthSq = nx * nx + nz * nz;
  if (!lengthSq) return null;
  return { t, offset: ((px - dx * t) * nx + (pz - dz * t) * nz) / lengthSq };
}

/** Height of a segment at (x, z), or undefined when the point is off its carriageway. */
function segmentHeight(s: Segment, x: number, z: number): number | undefined {
  const at = locateOnSegment(s.a, s.b, x, z);
  if (!at || at.offset < -s.left - COVER_TOLERANCE_M || at.offset > s.right + COVER_TOLERANCE_M) return undefined;
  return s.ya + (s.yb - s.ya) * at.t;
}

/** Consecutive sample pairs inside the graded stretch. */
export function gradedPairs(profile: RoadProfile): number[] {
  const out: number[] = [];
  for (let i = 1; i < profile.samples.length; i++) {
    if (!Number.isNaN(profile.heights[i - 1]) && !Number.isNaN(profile.heights[i])) out.push(i);
  }
  return out;
}

export function buildStreetSurface(
  roads: readonly Road[],
  junctions: readonly Junction[],
  decks: ReadonlyMap<string, number>,
  baseGround: GroundFn,
  graded: readonly GradedStreet[]
): StreetSurface {
  const settingsByRoad = new Map(graded.map((street) => [street.roadId, street]));
  const roadById = new Map(roads.map((r) => [r.id, r]));
  const pinsByRoad = new Map<string, Map<string, Pin>>();
  const pinFor = (roadId: string) => {
    let pins = pinsByRoad.get(roadId);
    if (!pins) pinsByRoad.set(roadId, (pins = new Map()));
    return pins;
  };

  for (const junction of junctions) {
    const members = junction.members.filter((m) => settingsByRoad.has(m.roadId) && !roadById.get(m.roadId)?.bridge);
    if (members.length === 0) continue;
    const first = roadById.get(members[0].roadId)!.nodes.find((node) => node.id === members[0].nodeId);
    if (!first) continue;
    const deckMember = junction.members.find((m) => decks.has(m.nodeId));
    const bounded = members.some((m) => settingsByRoad.get(m.roadId)?.maxGrade !== undefined);
    const groundY = baseGround(first.position.x, first.position.z) + ROAD_SURFACE_OFFSET_M;
    // Keep the existing pavement height where a bounded profile meets the rest of the network.
    let y = deckMember ? decks.get(deckMember.nodeId)! : groundY;
    if (bounded && !deckMember) {
      for (const { roadId, nodeId } of junction.members) {
        const road = roadById.get(roadId);
        if (!road || road.bridge || road.tunnel || road.nodes.length < 2) continue;
        const station = nodeStations(road).get(nodeId);
        if (station === undefined) continue;
        const profile = levelProfile(road, baseGround);
        if (profile.heights.length) {
          y = Math.max(y, interpolate(profile.stations, profile.heights, station));
        }
      }
    }
    const widest = Math.max(...junction.members.map((m) => (roadById.get(m.roadId)?.width ?? 0) / 2));
    const plateau = Math.min(PLATEAU_MAX_M, Math.max(PLATEAU_MIN_M, widest + PLATEAU_MARGIN_M));
    for (const m of members) {
      const platform = settingsByRoad.get(m.roadId)?.maxGrade === undefined ? plateau : 0;
      pinFor(m.roadId).set(m.nodeId, { y, source: deckMember ? "deck" : "junction", evidence: "derived", plateau: platform });
    }
  }
  for (const street of graded) {
    for (const control of street.controls ?? []) {
      const existing = pinFor(street.roadId).get(control.nodeId);
      pinFor(street.roadId).set(control.nodeId, {
        y: control.y, source: "reference", evidence: control.evidence, plateau: control.plateauM ?? existing?.plateau ?? 0,
      });
    }
  }

  const profiles = new Map<string, RoadProfile>();
  const segments: (Segment & { minX: number; maxX: number; minZ: number; maxZ: number })[] = [];
  for (const street of graded) {
    const road = roadById.get(street.roadId);
    if (!road || road.bridge || road.tunnel) continue;
    const profile = buildProfile(road, street, pinsByRoad.get(road.id) ?? new Map(), baseGround);
    if (!profile) continue;
    profiles.set(road.id, profile);
    const { samples, heights, section } = profile;
    const reach = Math.max(section.left, section.right) * 2 + 1;
    for (const i of gradedPairs(profile)) {
      const a = samples[i - 1], b = samples[i];
      if (a.x === b.x && a.z === b.z) continue;
      segments.push({
        roadId: road.id, a, b, ya: heights[i - 1], yb: heights[i], left: section.left, right: section.right,
        minX: Math.min(a.x, b.x) - reach, maxX: Math.max(a.x, b.x) + reach,
        minZ: Math.min(a.z, b.z) - reach, maxZ: Math.max(a.z, b.z) + reach,
      });
    }
  }

  const seams: RoadSeam[] = [];
  const candidates = (x: number, z: number, roadId?: string) => {
    const out: number[] = [];
    for (const s of segments) {
      if ((roadId && s.roadId !== roadId) || x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      const y = segmentHeight(s, x, z);
      if (y !== undefined) out.push(y);
    }
    for (const seam of seams) {
      if ((!roadId || roadId === seam.roadId) && seamContains(seam, { x, z })) out.push(seam.y);
    }
    return out;
  };
  const pick = (values: number[], nearY?: number) => {
    if (values.length === 0) return undefined;
    if (nearY === undefined) return Math.max(...values);
    return values.reduce((best, y) => (Math.abs(y - nearY) < Math.abs(best - nearY) ? y : best));
  };

  const approaches = new Map<Road, number[]>();
  for (const junction of junctions) {
    const anchors = new Map(junction.members.flatMap(({ roadId, nodeId }) => {
      const profile = profiles.get(roadId);
      const point = profile?.fixedJunctions && profile.points.find((p) => p.nodeId === nodeId);
      return point ? [[roadId, point.y] as const] : [];
    }));
    if (!anchors.size) continue;
    seams.push(...roadSeams(junction, roadById, anchors, WIDTH_TRANSITION_ROADS));
    for (const { roadId, nodeId } of junction.members) {
      const road = roadById.get(roadId);
      if (!road || road.bridge || road.tunnel || profiles.has(roadId)) continue;
      const station = nodeStations(road).get(nodeId);
      if (station === undefined) continue;
      const stations = approaches.get(road);
      if (stations) stations.push(station);
      else approaches.set(road, [station]);
    }
  }

  const surface: StreetSurface = {
    profiles,
    ...(seams.length ? { seams } : {}),
    heightAt: (x, z, nearY) => pick(candidates(x, z), nearY),
    heightsAt: (x, z) => candidates(x, z),
    profileHeightAt: (roadId, x, z) => pick(candidates(x, z, roadId)),
  };
  if (approaches.size) {
    const nearbyJunctions = junctions.filter((j) => j.members.some((m) => approaches.has(roadById.get(m.roadId)!)));
    const nearbyIds = new Set(nearbyJunctions.flatMap((j) => j.members.map((m) => m.roadId)));
    const nearbyRoads = roads.filter((road) => nearbyIds.has(road.id));
    surface.junctionApproaches = (groundAt) => {
      const roadSurface = buildRoadSurface(nearbyRoads, nearbyJunctions, groundAt, decks, surface);
      return [...approaches].flatMap(([road, stations]) => {
        const profile = roadSurface.profileOf(road);
        return profile ? [{ profile, stations }] : [];
      });
    };
  }
  return surface;
}

/** Local cut and fill so that graded streets sit on the ground. The source grid is not modified. */
export function gradeTerrainToStreets(base: TerrainGrid, surface: StreetSurface): TerrainGrid {
  const heights = Float32Array.from(base.heights);
  if (surface.profiles.size === 0) return { ...base, heights };
  const weight = new Float32Array(heights.length);
  const target = new Float32Array(heights.length);
  const nearest = new Float32Array(heights.length).fill(Infinity);
  const { cols, rows, cellSize, minX, minZ } = base;
  const visit = (x0: number, x1: number, z0: number, z1: number, fn: (index: number, x: number, z: number) => void) => {
    const c0 = Math.max(0, Math.floor((x0 - minX) / cellSize)), c1 = Math.min(cols - 1, Math.ceil((x1 - minX) / cellSize));
    const r0 = Math.max(0, Math.floor((z0 - minZ) / cellSize)), r1 = Math.min(rows - 1, Math.ceil((z1 - minZ) / cellSize));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) fn(r * cols + c, minX + c * cellSize, minZ + r * cellSize);
  };

  for (const profile of surface.profiles.values()) {
    const { samples, heights: ys } = profile;
    const full = sectionReach(profile.section) + FULL_BAND_M;
    const reach = full + SHOULDER_M;
    for (const i of gradedPairs(profile)) {
      const a = samples[i - 1], b = samples[i];
      const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz;
      if (!lengthSq) continue;
      visit(Math.min(a.x, b.x) - reach, Math.max(a.x, b.x) + reach, Math.min(a.z, b.z) - reach, Math.max(a.z, b.z) + reach,
        (index, x, z) => {
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq));
          const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
          if (d >= reach) return;
          const w = d <= full ? 1 : smoothUnit((reach - d) / SHOULDER_M);
          // Several segments reach a vertex with full weight; the nearest one gives its height, not the
          // first one visited, whose clamped end may be metres up or down the street.
          if (w < weight[index] || (w === weight[index] && d >= nearest[index])) return;
          weight[index] = w;
          nearest[index] = d;
          target[index] = ys[i - 1] + (ys[i] - ys[i - 1]) * t - GRADED_TERRAIN_CLEARANCE_M;
        });
    }
  }
  for (let i = 0; i < heights.length; i++) {
    if (weight[i] > 0) heights[i] = base.heights[i] + (target[i] - base.heights[i]) * weight[i];
  }

  // Under the carriageway and sidewalks the terrain must stay below the pavement, also where a steep
  // shoulder tilts a 10 m triangle up through a narrow street. Where it rises above, the three vertices
  // of that triangle drop by exactly the excess (the same triangles as heightAt and the terrain mesh),
  // so nothing beyond the street is cut deeper than needed.
  const ceilings: { x: number; z: number; y: number }[] = [];
  const sampleClearance = (
    { samples, heights: ys }: Pick<RoadProfile, "samples" | "heights">,
    i: number, from: number, to: number,
  ) => {
    const a = samples[i - 1], b = samples[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    for (let d = 0; d <= length + 1e-6; d += CLEARANCE_STEP_M) {
      const t = length ? Math.min(1, d / length) : 0;
      const y = ys[i - 1] + (ys[i] - ys[i - 1]) * t - CLEARANCE_GAP_M;
      const nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t;
      const cx = a.x + (b.x - a.x) * t, cz = a.z + (b.z - a.z) * t;
      for (let side = from; side < to; side += CLEARANCE_STEP_M) ceilings.push({ x: cx + nx * side, z: cz + nz * side, y });
      ceilings.push({ x: cx + nx * to, z: cz + nz * to, y });
    }
  };
  for (const profile of surface.profiles.values()) {
    const { section } = profile;
    const from = -(section.left + sidewalkExtent(section, -1));
    const to = section.right + sidewalkExtent(section, 1);
    for (const i of gradedPairs(profile)) sampleClearance(profile, i, from, to);
  }
  for (const { corners: [center, a, b], y } of surface.seams ?? []) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.hypot(a.x - center.x, a.z - center.z),
      Math.hypot(b.x - center.x, b.z - center.z)) / CLEARANCE_STEP_M));
    for (let i = 0; i <= steps; i++) {
      for (const side of [0, 0.5, 1]) {
        const x = center.x + (a.x + (b.x - a.x) * side - center.x) * i / steps;
        const z = center.z + (a.z + (b.z - a.z) * side - center.z) * i / steps;
        ceilings.push({ x, z, y: y - CLEARANCE_GAP_M });
      }
    }
  }
  const triangle = (x: number, z: number): [number, number, number, number, number, number] => {
    const gx = Math.max(0, Math.min(cols - 1, (x - minX) / cellSize));
    const gz = Math.max(0, Math.min(rows - 1, (z - minZ) / cellSize));
    const col = Math.min(cols - 2, Math.floor(gx)), row = Math.min(rows - 2, Math.floor(gz));
    const fx = gx - col, fz = gz - row;
    const a = row * cols + col, b = a + 1, c = a + cols, d = c + 1;
    return fx + fz <= 1 ? [a, b, c, 1 - fx - fz, fx, fz] : [d, b, c, fx + fz - 1, 1 - fz, 1 - fx];
  };
  const cut = () => {
    let worst = 0;
    for (const p of ceilings) {
      const [i, j, k, wi, wj, wk] = triangle(p.x, p.z);
      const excess = heights[i] * wi + heights[j] * wj + heights[k] * wk - p.y;
      if (excess <= 0) continue;
      heights[i] -= excess;
      heights[j] -= excess;
      heights[k] -= excess;
      worst = Math.max(worst, excess);
    }
    return worst;
  };
  for (let pass = 0; pass < CLEARANCE_PASSES; pass++) {
    if (cut() < 1e-3) break;
  }
  if (surface.junctionApproaches) {
    const terrain = { ...base, heights };
    const fade = ROAD_PROFILE.pinFadeM;
    for (let pass = 0; pass < CLEARANCE_PASSES; pass++) {
      ceilings.length = 0;
      for (const { profile, stations } of surface.junctionApproaches((x, z) => heightAt(terrain, x, z))) {
        const half = profile.road.width / 2;
        for (let i = 1; i < profile.samples.length; i++) {
          if (stations.some((s) => s + fade >= profile.stations[i - 1] && s - fade <= profile.stations[i])) {
            sampleClearance(profile, i, -half, half);
          }
        }
      }
      if (cut() < 1e-3) break;
    }
  }
  return { ...base, heights };
}
