import type { GroundFn } from "../terrain";
import type { Junction, Road } from "../types";
import { locateOnSegment, type StreetSurface } from "./gradeProfile";
import { ROAD_SURFACE_OFFSET_M, sampleRoad } from "./roadMesh";

// Vertical profile of every ordinary street (SPRINT-2), derived from the editable nodes and the terrain
// on every change; never saved. The carriageway is level across and never below the ground under it;
// where it stands above the ground, an embankment joins its edge to the terrain. Connected streets share
// one height at their junction; a bridge deck or a graded street sets that height. The terrain itself is
// not modified, so the whole city can be profiled on every edit.

export const ROAD_PROFILE = {
  /** Spacing of the ground samples under the carriageway, along and across. */
  alongStepM: 1,
  acrossStepM: 1,
  /** Half window of the triangular average that removes the folds of the 10 m grid. */
  smoothHalfWindowM: 10,
  /** Distance over which a junction height blends into the street's own profile. */
  pinFadeM: 25,
  /** Horizontal run of an embankment per metre of fill, and its limits. */
  embankmentRatio: 1.5,
  embankmentMinM: 0.6,
  embankmentMaxM: 10,
  /** The embankment meets the terrain this far below it, so that no seam shows. */
  embankmentToeM: 0.05,
};

type Sample = ReturnType<typeof sampleRoad>[number];

export interface LevelProfile {
  road: Road;
  samples: readonly Sample[];
  stations: Float64Array;
  /** Carriageway height at each sample, level across the street. */
  heights: Float64Array;
  /** Horizontal run of the embankment at each sample, left (−normal) and right (+normal). */
  runLeft: Float64Array;
  runRight: Float64Array;
  /** Stretches around junctions where no embankment is drawn: it would cross the other carriageway. */
  junctionStops?: readonly { station: number; radius: number }[];
}

export interface RoadSurface {
  /** The profile of a street, or undefined for bridges, tunnels and graded streets. Unknown roads (a draft
   *  or a road being dragged) get their own profile, without junction heights. */
  profileOf(road: Road): LevelProfile | undefined;
  /** Height of a street carriageway or embankment at (x, z); with `nearY`, the closest to that height. */
  heightAt(x: number, z: number, nearY?: number): number | undefined;
  /** Every carriageway or embankment over (x, z), where several overlap (the collision core's stack). */
  heightsAt?(x: number, z: number): number[];
}

function smoothUnit(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function embankments(samples: readonly Sample[], heights: Float64Array, half: number, groundAt: GroundFn) {
  const runLeft = new Float64Array(samples.length);
  const runRight = new Float64Array(samples.length);
  const { embankmentRatio, embankmentMinM, embankmentMaxM } = ROAD_PROFILE;
  samples.forEach((s, i) => {
    for (const side of [-1, 1]) {
      const fill = heights[i] - groundAt(s.x + s.nx * side * half, s.z + s.nz * side * half);
      const run = Math.max(embankmentMinM, Math.min(embankmentMaxM, fill * embankmentRatio));
      (side < 0 ? runLeft : runRight)[i] = run;
    }
  });
  return { runLeft, runRight };
}

function stationsOf(samples: readonly Sample[]): Float64Array {
  const stations = new Float64Array(samples.length);
  for (let i = 1; i < samples.length; i++) {
    stations[i] = stations[i - 1] + Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z);
  }
  return stations;
}

/** Highest ground across the carriageway at evenly spaced stations from sample a (first) to b (last). */
function segmentEnvelope(a: Sample, b: Sample, half: number, groundAt: GroundFn): Float64Array {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const along = Math.max(1, Math.ceil(length / ROAD_PROFILE.alongStepM));
  const across = Math.max(2, Math.ceil((2 * half) / ROAD_PROFILE.acrossStepM));
  const top = new Float64Array(along + 1).fill(-Infinity);
  for (let j = 0; j <= along; j++) {
    const t = j / along;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    const nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t;
    for (let c = 0; c <= across; c++) {
      const offset = -half + (2 * half * c) / across;
      top[j] = Math.max(top[j], groundAt(x + nx * offset, z + nz * offset));
    }
  }
  return top;
}

/** Triangular moving average that only raises: each value becomes max(itself, local average). */
function raiseToAverage(stations: Float64Array, values: ArrayLike<number>): Float64Array {
  const n = stations.length;
  const out = new Float64Array(n);
  const window = ROAD_PROFILE.smoothHalfWindowM;
  for (let a = 0; a < n; a++) {
    let sum = 0, weight = 0;
    for (let b = a; b >= 0 && stations[a] - stations[b] < window; b--) {
      const w = 1 - (stations[a] - stations[b]) / window;
      sum += w * values[b];
      weight += w;
    }
    for (let b = a + 1; b < n && stations[b] - stations[a] < window; b++) {
      const w = 1 - (stations[b] - stations[a]) / window;
      sum += w * values[b];
      weight += w;
    }
    out[a] = Math.max(values[a], sum / weight);
  }
  return out;
}

const rawCache = new WeakMap<Road, { groundAt: GroundFn; profile: LevelProfile }>();

/**
 * The street's own profile, before junction heights. Each sample starts at the highest ground across the
 * carriageway; a triangular average fills the dips, never lowering a sample; then each strip between two
 * samples is lifted just enough that the ground under it stays below the pavement.
 */
export function levelProfile(road: Road, groundAt: GroundFn): LevelProfile {
  const cached = rawCache.get(road);
  if (cached && cached.groundAt === groundAt) return cached.profile;
  const samples = sampleRoad(road, new Map());
  const n = samples.length;
  const half = road.width / 2;
  const stations = stationsOf(samples);
  // Highest ground across the carriageway, every metre along each strip between two samples.
  const envelopes = Array.from({ length: Math.max(0, n - 1) }, (_, k) => segmentEnvelope(samples[k], samples[k + 1], half, groundAt));
  const floor = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const across = i < n - 1 ? envelopes[i][0] : envelopes[i - 1][envelopes[i - 1].length - 1];
    floor[i] = across + ROAD_SURFACE_OFFSET_M;
  }
  // Fill the dips (never lowering), clear every strip, then fill the kinks that clearing left.
  const heights = raiseToAverage(stations, floor);
  // Between two samples the pavement is a straight chord: where the ground rises above it, lift both
  // ends by exactly the shortfall. Lifting never uncovers the neighbouring strip, so one pass suffices.
  envelopes.forEach((top, k) => {
    let shortfall = 0;
    for (let j = 0; j < top.length; j++) {
      const t = j / (top.length - 1);
      shortfall = Math.max(shortfall, top[j] + ROAD_SURFACE_OFFSET_M - (heights[k] + (heights[k + 1] - heights[k]) * t));
    }
    if (shortfall > 0) {
      heights[k] += shortfall;
      heights[k + 1] += shortfall;
    }
  });
  heights.set(raiseToAverage(stations, heights));
  const profile: LevelProfile = { road, samples, stations, heights, ...embankments(samples, heights, half, groundAt) };
  rawCache.set(road, { groundAt, profile });
  return profile;
}

function nodeStation(road: Road, nodeId: string): number | undefined {
  let s = 0;
  for (let i = 0; i < road.nodes.length; i++) {
    if (i > 0) s += Math.hypot(road.nodes[i].position.x - road.nodes[i - 1].position.x, road.nodes[i].position.z - road.nodes[i - 1].position.z);
    if (road.nodes[i].id === nodeId) return s;
  }
  return undefined;
}

function valueAt(stations: Float64Array, values: Float64Array, s: number): number {
  const n = stations.length;
  if (s <= stations[0]) return values[0];
  if (s >= stations[n - 1]) return values[n - 1];
  let i = 1;
  while (stations[i] < s) i++;
  const t = (s - stations[i - 1]) / (stations[i] - stations[i - 1] || 1);
  return values[i - 1] + (values[i] - values[i - 1]) * t;
}

interface JunctionCorrection { station: number; correction: number; fixed: boolean }

/** Corrections that bring a profile to its junction heights and fade out along the street. */
function applyPins(raw: LevelProfile, pins: JunctionCorrection[], groundAt: GroundFn): LevelProfile {
  if (pins.length === 0) return raw;
  pins.sort((a, b) => a.station - b.station);
  const fade = ROAD_PROFILE.pinFadeM;
  const correction = (s: number) => {
    let i = 0;
    while (i < pins.length && pins[i].station < s) i++;
    const before = pins[i - 1], after = pins[i];
    if (before && after && after.station - before.station <= 2 * fade) {
      const t = (s - before.station) / (after.station - before.station || 1);
      return before.correction + (after.correction - before.correction) * t;
    }
    let value = 0;
    if (before) value += before.correction * smoothUnit(1 - (s - before.station) / fade);
    if (after) value += after.correction * smoothUnit(1 - (after.station - s) / fade);
    return value;
  };
  // Fixed junctions tie into a graded carriageway with cut and fill. Other junctions only lift the
  // ordinary profile, which already clears the ungraded terrain.
  const fixed = pins.filter((pin) => pin.fixed);
  const heights = Float64Array.from(raw.heights, (y, i) => {
    const station = raw.stations[i];
    const adjustment = correction(station);
    if (adjustment >= 0) return y + adjustment;
    const weight = Math.max(0, ...fixed.map((pin) => smoothUnit(1 - Math.abs(pin.station - station) / fade)));
    return y + weight * adjustment;
  });
  return { ...raw, heights, ...embankments(raw.samples, heights, raw.road.width / 2, groundAt) };
}

interface Strip {
  a: Sample; b: Sample; ya: number; yb: number; half: number;
  runLeft: number; runRight: number;
  /** Whether buildRoadMesh draws this strip's embankments (none around a junction). */
  embanked: boolean;
}

const CELL_M = 20;

function indexStrips(profiles: ReadonlyMap<string, LevelProfile>): Map<string, Strip[]> {
  const cells = new Map<string, Strip[]>();
  for (const profile of profiles.values()) {
    const half = profile.road.width / 2;
    // The same rule as the mesh's embankments: none where either end is around a junction.
    const atJunction = (i: number) => profile.junctionStops?.some((j) => Math.abs(profile.stations[i] - j.station) < j.radius) ?? false;
    for (let i = 1; i < profile.samples.length; i++) {
      const strip: Strip = {
        a: profile.samples[i - 1], b: profile.samples[i], ya: profile.heights[i - 1], yb: profile.heights[i], half,
        runLeft: Math.max(profile.runLeft[i - 1], profile.runLeft[i]), runRight: Math.max(profile.runRight[i - 1], profile.runRight[i]),
        embanked: !atJunction(i - 1) && !atJunction(i),
      };
      const reach = (half + Math.max(strip.runLeft, strip.runRight)) * 2;
      const c0 = Math.floor((Math.min(strip.a.x, strip.b.x) - reach) / CELL_M), c1 = Math.floor((Math.max(strip.a.x, strip.b.x) + reach) / CELL_M);
      const r0 = Math.floor((Math.min(strip.a.z, strip.b.z) - reach) / CELL_M), r1 = Math.floor((Math.max(strip.a.z, strip.b.z) + reach) / CELL_M);
      for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
        const key = `${c}:${r}`;
        let list = cells.get(key);
        if (!list) cells.set(key, (list = []));
        list.push(strip);
      }
    }
  }
  return cells;
}

/**
 * Profiles of every ordinary street, joined at their junctions, with a spatial index for height
 * queries. `decks` and `streets` set the height of junctions shared with bridges and graded streets.
 */
export function buildRoadSurface(
  roads: readonly Road[],
  junctions: readonly Junction[],
  groundAt: GroundFn,
  decks: ReadonlyMap<string, number> = new Map(),
  streets?: StreetSurface | null
): RoadSurface {
  const levelled = (road: Road) => !road.bridge && !road.tunnel && !streets?.profiles.has(road.id) && road.nodes.length > 1;
  const raw = new Map<string, LevelProfile>();
  for (const road of roads) if (levelled(road)) raw.set(road.id, levelProfile(road, groundAt));

  const roadById = new Map(roads.map((r) => [r.id, r]));
  const pinsByRoad = new Map<string, JunctionCorrection[]>();
  const stopsByRoad = new Map<string, { station: number; radius: number }[]>();
  for (const junction of junctions) {
    let deck: number | undefined, graded: number | undefined, fixed = false, highest = -Infinity;
    const own: { roadId: string; station: number; y: number }[] = [];
    const widest = Math.max(...junction.members.map((m) => (roadById.get(m.roadId)?.width ?? 0) / 2));
    for (const m of junction.members) {
      const road = roadById.get(m.roadId);
      const node = road?.nodes.find((n) => n.id === m.nodeId);
      if (!road || !node) continue;
      if (decks.has(m.nodeId)) deck = decks.get(m.nodeId);
      const profile = raw.get(road.id);
      if (profile) {
        const station = nodeStation(road, m.nodeId)!;
        const y = valueAt(profile.stations, profile.heights, station);
        own.push({ roadId: road.id, station, y });
        highest = Math.max(highest, y);
      } else if (streets?.profiles.has(road.id)) {
        graded ??= streets.profileHeightAt(road.id, node.position.x, node.position.z);
        const grade = streets.profiles.get(road.id)!;
        const anchor = grade.fixedJunctions && grade.points.find((p) => p.nodeId === m.nodeId);
        if (anchor) {
          graded = anchor.y;
          fixed = true;
        }
      }
    }
    for (const o of own) {
      let list = stopsByRoad.get(o.roadId);
      if (!list) stopsByRoad.set(o.roadId, (list = []));
      list.push({ station: o.station, radius: widest + 1 });
    }
    const pin = deck ?? graded ?? highest;
    if (own.length === 0 || !Number.isFinite(pin)) continue;
    for (const o of own) {
      if (Math.abs(pin - o.y) < 1e-9 && own.length === 1) continue;
      let list = pinsByRoad.get(o.roadId);
      if (!list) pinsByRoad.set(o.roadId, (list = []));
      list.push({ station: o.station, correction: pin - o.y, fixed });
    }
  }

  const profiles = new Map<string, LevelProfile>();
  for (const [id, profile] of raw) {
    const pinned = applyPins(profile, pinsByRoad.get(id) ?? [], groundAt);
    const stops = stopsByRoad.get(id);
    profiles.set(id, stops ? { ...pinned, junctionStops: stops } : pinned);
  }

  // The spatial index serves only height queries (the walker): built on the first one, not on every edit.
  let index: Map<string, Strip[]> | undefined;
  const cellsOf = () => (index ??= indexStrips(profiles));

  return {
    profileOf(road) {
      const known = profiles.get(road.id);
      if (known && known.road === road) return known;
      return levelled(road) ? levelProfile(road, groundAt) : undefined;
    },
    heightAt(x, z, nearY) {
      let best: number | undefined;
      for (const h of stripHeights(x, z, false)) {
        if (best === undefined) best = h;
        else if (nearY === undefined ? h > best : Math.abs(h - nearY) < Math.abs(best - nearY)) best = h;
      }
      return best;
    },
    // Only what the mesh draws: no embankment where buildRoadMesh leaves it out, around junctions.
    heightsAt: (x, z) => stripHeights(x, z, true),
  };

  function stripHeights(x: number, z: number, drawnOnly: boolean): number[] {
    const out: number[] = [];
    for (const s of cellsOf().get(`${Math.floor(x / CELL_M)}:${Math.floor(z / CELL_M)}`) ?? []) {
      const at = locateOnSegment(s.a, s.b, x, z);
      if (!at) continue;
      const y = s.ya + (s.yb - s.ya) * at.t;
      const off = at.offset;
      if (Math.abs(off) <= s.half + 0.05) out.push(y);
      else if (!drawnOnly || s.embanked) {
        const run = off < 0 ? s.runLeft : s.runRight;
        const beyond = Math.abs(off) - s.half;
        if (beyond <= run) {
          const ground = groundAt(x, z);
          out.push(Math.max(ground, y + (ground - ROAD_PROFILE.embankmentToeM - y) * (beyond / run)));
        }
      }
    }
    return out;
  }
}

/**
 * Height of the approach street at each bridge abutment: the highest own profile of the ordinary streets
 * that meet the bridge there, so that the deck starts at the pavement instead of the bare ground.
 * Junctions with a graded street keep their old abutment, which the graded profile is pinned to.
 */
export function approachHeights(
  roads: readonly Road[],
  junctions: readonly Junction[],
  groundAt: GroundFn,
  streets?: StreetSurface | null
): Map<string, number> {
  const roadById = new Map(roads.map((r) => [r.id, r]));
  const heights = new Map<string, number>();
  for (const junction of junctions) {
    const members = junction.members.map((m) => ({ m, road: roadById.get(m.roadId) }));
    const bridges = members.filter(({ road }) => road?.bridge);
    if (bridges.length === 0 || members.some(({ road }) => road && streets?.profiles.has(road.id))) continue;
    let top = -Infinity;
    for (const { m, road } of members) {
      if (!road || road.bridge || road.tunnel || road.nodes.length < 2) continue;
      const profile = levelProfile(road, groundAt);
      const station = nodeStation(road, m.nodeId);
      if (station !== undefined) top = Math.max(top, valueAt(profile.stations, profile.heights, station));
    }
    if (Number.isFinite(top)) for (const { m } of bridges) heights.set(m.nodeId, top);
  }
  return heights;
}

let last: { args: unknown[]; surface: RoadSurface } | undefined;

/** `buildRoadSurface` for the live scene: the layers that draw and walk the streets share one result. */
export function sharedRoadSurface(
  roads: readonly Road[], junctions: readonly Junction[], groundAt: GroundFn,
  decks: ReadonlyMap<string, number>, streets?: StreetSurface | null
): RoadSurface {
  const args = [roads, junctions, groundAt, decks, streets];
  if (last && last.args.every((a, i) => a === args[i])) return last.surface;
  last = { args, surface: buildRoadSurface(roads, junctions, groundAt, decks, streets) };
  return last.surface;
}
