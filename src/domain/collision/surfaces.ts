import type { StreetSurface } from "../geometry/gradeProfile";
import type { RoadSurface } from "../geometry/roadSurface";
import type { SidewalkLayout } from "../geometry/streetSection";
import type { GroundFn } from "../terrain";
import type { Road, Vec2 } from "../types";
import { aabbOf, closestOnSegment, pointInPolygon } from "./shapes";

// WALKABLE SURFACES. Where a body can stand: every surface over a plan point, as a stack, instead of
// one height picked by a fixed priority. A bridge deck, the street under it, a sidewalk and the terrain
// can all be over the same point; which one a body stands on is decided by the body's own height and
// step rules (`pickSupport`), never by which provider answered first.

export type SurfaceKind = "deck" | "sidewalk" | "street" | "terrain";

export interface SurfaceSample {
  y: number;
  kind: SurfaceKind;
  /** The bridge whose deck this is. */
  roadId?: string;
}

export interface WalkablePlatform {
  polygon: readonly Vec2[];
  yMin: number;
  slope?: { start: Vec2 & { y: number }; end: Vec2 & { y: number } };
}

export interface SurfaceInputs {
  roads: readonly Road[];
  decks: ReadonlyMap<string, number>;
  groundAt: GroundFn;
  streets?: Pick<StreetSurface, "heightAt" | "heightsAt"> | null;
  sidewalks?: Pick<SidewalkLayout, "heightAt"> | null;
  platforms?: readonly WalkablePlatform[];
  levelled?: Pick<RoadSurface, "heightAt" | "heightsAt">;
  /**
   * The drawn road surface (meshSurface over the road mesh's pavement triangles). When present it is
   * the carriageway: the analytic profiles are not asked, so the body stands on what is drawn.
   */
  pavement?: { heightsAt(x: number, z: number): number[] } | null;
}

export interface DeckSegment {
  roadId: string;
  a: Vec2;
  b: Vec2;
  deckA: number;
  deckB: number;
  halfWidth: number;
}

export interface WalkableSurfaces {
  /** Every surface over (x, z). Streets that overlap answer with the one closest to `nearY`. */
  stackAt(x: number, z: number, nearY: number): SurfaceSample[];
  /** The deck segments of the network (bridges), indexed in plan view. */
  decksNear(x: number, z: number, radius: number): readonly DeckSegment[];
  readonly deckSegments: readonly DeckSegment[];
  groundAt: GroundFn;
}

/** How far past its carriageway edge a deck still carries a body (the parapet stands there). */
export const DECK_EDGE_REACH_M = 0.6;
const DECK_CELL_M = 32;

export function createWalkableSurfaces({ roads, decks, groundAt, streets, sidewalks, platforms, levelled, pavement }: SurfaceInputs): WalkableSurfaces {
  const platformBounds = platforms?.map((platform) => ({ platform, bounds: aabbOf(platform.polygon) })) ?? [];
  const deckSegments: DeckSegment[] = [];
  for (const road of roads) {
    if (!road.bridge) continue;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1], b = road.nodes[i];
      deckSegments.push({
        roadId: road.id,
        a: a.position,
        b: b.position,
        deckA: decks.get(a.id) ?? groundAt(a.position.x, a.position.z),
        deckB: decks.get(b.id) ?? groundAt(b.position.x, b.position.z),
        halfWidth: road.width / 2,
      });
    }
  }
  const cells = new Map<string, DeckSegment[]>();
  for (const s of deckSegments) {
    const r = s.halfWidth + DECK_EDGE_REACH_M;
    const c0 = Math.floor((Math.min(s.a.x, s.b.x) - r) / DECK_CELL_M), c1 = Math.floor((Math.max(s.a.x, s.b.x) + r) / DECK_CELL_M);
    const r0 = Math.floor((Math.min(s.a.z, s.b.z) - r) / DECK_CELL_M), r1 = Math.floor((Math.max(s.a.z, s.b.z) + r) / DECK_CELL_M);
    for (let c = c0; c <= c1; c++) for (let w = r0; w <= r1; w++) {
      const key = `${c}:${w}`;
      const list = cells.get(key);
      if (list) list.push(s);
      else cells.set(key, [s]);
    }
  }
  const segmentsAt = (x: number, z: number) => cells.get(`${Math.floor(x / DECK_CELL_M)}:${Math.floor(z / DECK_CELL_M)}`) ?? [];
  const analytic = (provider: Pick<RoadSurface, "heightAt" | "heightsAt"> | null | undefined, x: number, z: number, nearY: number) => {
    if (provider?.heightsAt) return provider.heightsAt(x, z);
    const y = provider?.heightAt(x, z, nearY);
    return y === undefined ? [] : [y];
  };
  const carriagewaysAt = (x: number, z: number, nearY: number): number[] =>
    pavement ? pavement.heightsAt(x, z) : [...analytic(streets, x, z, nearY), ...analytic(levelled, x, z, nearY)];

  return {
    deckSegments,
    groundAt,
    decksNear(x, z, radius) {
      const out = new Set<DeckSegment>();
      for (let c = Math.floor((x - radius) / DECK_CELL_M); c <= Math.floor((x + radius) / DECK_CELL_M); c++) {
        for (let w = Math.floor((z - radius) / DECK_CELL_M); w <= Math.floor((z + radius) / DECK_CELL_M); w++) {
          for (const s of cells.get(`${c}:${w}`) ?? []) out.add(s);
        }
      }
      return [...out];
    },
    stackAt(x, z, nearY) {
      const stack: SurfaceSample[] = [{ y: groundAt(x, z), kind: "terrain" }];
      const sidewalk = sidewalks?.heightAt(x, z);
      if (sidewalk !== undefined) stack.push({ y: sidewalk, kind: "sidewalk" });
      for (const { platform, bounds } of platformBounds) {
        if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) continue;
        if (!pointInPolygon(x, z, platform.polygon)) continue;
        let y = platform.yMin;
        if (platform.slope) {
          const { start, end } = platform.slope;
          const { t } = closestOnSegment(x, z, start, end);
          y = start.y + (end.y - start.y) * t;
        }
        stack.push({ y, kind: "sidewalk" });
      }
      // Every carriageway over the point, not only the one nearest the body: where two overlap, the
      // body must see the upper one to stay on it. The drawn pavement, when known, is the carriageway.
      for (const y of carriagewaysAt(x, z, nearY)) stack.push({ y, kind: "street" });
      // One deck per bridge: the height at the nearest point of its whole centre line, so a joint between
      // two spans never lends the next span's node height to a point still on the previous one.
      const nearest = new Map<string, { distance: number; y: number; halfWidth: number }>();
      for (const s of segmentsAt(x, z)) {
        const c = closestOnSegment(x, z, s.a, s.b);
        const distance = Math.hypot(x - c.x, z - c.z);
        const best = nearest.get(s.roadId);
        if (!best || distance < best.distance) nearest.set(s.roadId, { distance, y: s.deckA + (s.deckB - s.deckA) * c.t, halfWidth: s.halfWidth });
      }
      for (const [roadId, d] of nearest) {
        if (d.distance <= d.halfWidth + DECK_EDGE_REACH_M) stack.push({ y: d.y, kind: "deck", roadId });
      }
      return stack;
    },
  };
}

export interface SupportRules {
  /** Highest rise a body takes in one move without it counting as a wall (a kerb, a stair). */
  stepUp: number;
  /** Largest drop a body follows in one move; anything deeper is a fall. */
  snapDown: number;
}

export type SupportPick =
  | { status: "ground"; sample: SurfaceSample }
  /** Nothing within reach below: the body falls toward `sample` (the highest surface under it). */
  | { status: "falling"; sample: SurfaceSample }
  /** Every surface is too high to step on: a wall for this body. */
  | { status: "blocked"; sample: SurfaceSample };

/**
 * The surface a body at height `fromY` stands on after a move: the highest one within its step and
 * snap reach, as a wheel or a foot rests on the top of whatever is under it. A deck 6 m overhead or a
 * sidewalk 0.8 m over the carriageway is out of reach and never lifts it; of two carriageways drawn
 * over each other, it rides the visible, upper one.
 */
export function pickSupport(stack: readonly SurfaceSample[], fromY: number, rules: SupportRules): SupportPick {
  let best: SurfaceSample | undefined;
  let below: SurfaceSample | undefined, above: SurfaceSample | undefined;
  for (const s of stack) {
    const rise = s.y - fromY;
    if (rise <= rules.stepUp && rise >= -rules.snapDown) {
      if (!best || s.y > best.y) best = s;
    } else if (rise < -rules.snapDown) {
      if (!below || s.y > below.y) below = s;
    } else if (!above || s.y < above.y) above = s;
  }
  if (best) return { status: "ground", sample: best };
  if (below) return { status: "falling", sample: below };
  return { status: "blocked", sample: above! };
}

/** The surface closest to `nearY` (a query, not a move: placement, deck starts, the debug view). */
export function nearestSurface(stack: readonly SurfaceSample[], nearY: number): SurfaceSample {
  let best = stack[0];
  for (const s of stack) {
    const gap = Math.abs(s.y - nearY), bestGap = Math.abs(best.y - nearY);
    if (gap < bestGap - 1e-6 || (Math.abs(gap - bestGap) <= 1e-6 && s.y > best.y)) best = s;
  }
  return best;
}
