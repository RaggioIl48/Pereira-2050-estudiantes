import type { GroundFn } from "../terrain";
import type { Building, Vec2 } from "../types";
import { worldFootprint } from "./footprint";

// How a building meets sloping ground (SPRINT-2). Derived from the editable building and the terrain
// on every change; never saved. The foundation is separate geometry: the building above it keeps a
// flat floor and is never deformed to fit the slope.

export type FoundationKind = "flush" | "plinth" | "stepped" | "piles";

export interface FoundationSettings {
  /** Deepest the floor may sit below the highest ground under the footprint (cut into the slope). */
  embedM: number;
  /** Largest gap under the floor, on the downhill side, for each kind. Above `steppedMaxM`: piles. */
  flushMaxM: number;
  plinthMaxM: number;
  steppedMaxM: number;
  /** How far every footing reaches below the ground under it. */
  sinkM: number;
  /** Height of each step of a stepped footing. */
  stepM: number;
  /** Largest distance between support points along an edge, and between piles. */
  supportSpacingM: number;
  /** Piles only under small footprints; a larger building keeps a stepped base (a basement wall). */
  pilesMaxFootprintM2: number;
  pileSizeM: number;
  slabM: number;
}

/** Estimates, not survey data: chosen so that a 10 m grid slope reads as a believable hillside base. */
export const FOUNDATION_SETTINGS: FoundationSettings = {
  embedM: 0.4,
  flushMaxM: 0.3,
  plinthMaxM: 1.5,
  steppedMaxM: 4.5,
  sinkM: 0.6,
  stepM: 1.2,
  supportSpacingM: 4,
  pilesMaxFootprintM2: 160,
  pileSizeM: 0.45,
  slabM: 0.35,
};

export interface SupportPoint extends Vec2 {
  /** Index of the footprint edge the point lies on; -1 for the centre. */
  edge: number;
}

export interface CheckedSupport extends SupportPoint {
  ground: number;
  /** Bottom of the footing at this point. */
  bottom: number;
}

export interface FoundationPlan {
  kind: FoundationKind;
  /** Ground floor of the building: walls start here. */
  floorY: number;
  minGround: number;
  maxGround: number;
  /** Fall of the ground across the footprint. */
  drop: number;
  /** Gap between the floor and the lowest ground, filled by the foundation. */
  clearance: number;
  supports: readonly CheckedSupport[];
  /** Largest height of a footing above its ground; ≤ 0 means every support bears on the ground. */
  maxFloatM: number;
  /** How deep the floor sits below the highest ground. */
  maxPenetrationM: number;
}

function signedArea(polygon: readonly Vec2[]): number {
  let doubled = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    doubled += a.x * b.z - b.x * a.z;
  }
  return doubled / 2;
}

/** The footprint with a positive signed area, the order the building geometry uses. */
export function orientedFootprint(building: Building): Vec2[] {
  const outline = worldFootprint(building);
  return signedArea(outline) > 0 ? outline : [...outline].reverse();
}

/** Points along every footprint edge, at most `supportSpacingM` apart, then the centre. */
export function supportPoints(building: Building, settings: FoundationSettings = FOUNDATION_SETTINGS): SupportPoint[] {
  const polygon = orientedFootprint(building);
  const points: SupportPoint[] = [];
  polygon.forEach((a, edge) => {
    const b = polygon[(edge + 1) % polygon.length];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / settings.supportSpacingM));
    for (let k = 0; k < steps; k++) {
      points.push({ x: a.x + (b.x - a.x) * k / steps, z: a.z + (b.z - a.z) * k / steps, edge });
    }
  });
  points.push({ x: building.position.x, z: building.position.z, edge: -1 });
  return points;
}

export function foundationKind(clearance: number, settings: FoundationSettings, footprintM2 = 0): FoundationKind {
  if (clearance <= settings.flushMaxM) return "flush";
  if (clearance <= settings.plinthMaxM) return "plinth";
  if (clearance <= settings.steppedMaxM || footprintM2 > settings.pilesMaxFootprintM2) return "stepped";
  return "piles";
}

/** Bottom of a stepped footing under the floor: whole steps, at least `sinkM` below the ground. */
export function steppedBottom(floorY: number, ground: number, settings: FoundationSettings): number {
  return floorY - settings.stepM * Math.ceil((floorY - ground + settings.sinkM) / settings.stepM - 1e-9);
}

const planCache = new WeakMap<Building, { groundAt: GroundFn; plan: FoundationPlan }>();

/** `analyseFoundation` with the default settings, cached per building object and terrain. */
export function foundationPlan(building: Building, groundAt: GroundFn): FoundationPlan {
  const cached = planCache.get(building);
  if (cached && cached.groundAt === groundAt) return cached.plan;
  const plan = analyseFoundation(building, groundAt);
  planCache.set(building, { groundAt, plan });
  return plan;
}

/** Where a building's walls start: its floor, or below the lowest ground when no foundation shows. */
export const FLUSH_SINK_M = 1;
export function buildingBase(building: Building, groundAt: GroundFn): { floorY: number; bottom: number; plan: FoundationPlan } {
  const plan = foundationPlan(building, groundAt);
  return { floorY: plan.floorY, bottom: plan.kind === "flush" ? plan.minGround - FLUSH_SINK_M : plan.floorY, plan };
}

export function analyseFoundation(
  building: Building,
  groundAt: GroundFn,
  settings: FoundationSettings = FOUNDATION_SETTINGS
): FoundationPlan {
  const points = supportPoints(building, settings).map((p) => ({ ...p, ground: groundAt(p.x, p.z) }));
  const grounds = points.map((p) => p.ground);
  const minGround = Math.min(...grounds);
  const maxGround = Math.max(...grounds);
  const drop = maxGround - minGround;
  const floorY = maxGround - Math.min(settings.embedM, drop);
  const clearance = floorY - minGround;
  const kind = foundationKind(clearance, settings, signedArea(orientedFootprint(building)));
  const supports: CheckedSupport[] = points.map((p) => ({
    ...p,
    bottom: kind === "stepped" ? steppedBottom(floorY, p.ground, settings) : Math.min(floorY, p.ground) - settings.sinkM,
  }));
  return {
    kind, floorY, minGround, maxGround, drop, clearance, supports,
    maxFloatM: Math.max(...supports.map((s) => s.bottom - s.ground)),
    maxPenetrationM: maxGround - floorY,
  };
}
