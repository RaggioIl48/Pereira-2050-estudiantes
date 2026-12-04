import { Building, Junction, Road, Vec2 } from "./types";
import { GroundFn, TerrainHit } from "./terrain";
import type { StreetSurface } from "./geometry/gradeProfile";
import type { SidewalkLayout } from "./geometry/streetSection";
import type { RoadSurface } from "./geometry/roadSurface";
import { bodyContacts, moveBody, WALKER_BODY, type BodySpec, type BodyState, type CollisionWorld, type MoveResult } from "./collision/body";
import { buildCollisionWorld } from "./collision/collisionWorld";
import type { ObstacleIndex } from "./collision/obstacles";
import type { StructureColliderSet } from "./collision/structureColliders";
import { closestOnSegment } from "./collision/shapes";
import { nearestSurface, type WalkablePlatform } from "./collision/surfaces";

// The walker's and driver's view of the world, on the collision core (src/domain/collision): solids
// from buildings, bridges and structure assets, and the stack of walkable surfaces. Kept as the
// entry point the scene, traffic and tests already use.

const QUERY_RADIUS_M = 0.4;

export interface WalkWorld extends CollisionWorld {
  /** A solid at (x, z) for a body standing on the surface nearest `y` (the ground level by default). */
  collides(x: number, z: number, y?: number): boolean;
  /** Moves a walker as far as possible toward `to`, sliding along walls instead of stopping dead. */
  step(from: Vec2, to: Vec2, y?: number): Vec2;
  /** A body's full move: substeps, step and slope rules, contacts. */
  move(body: BodySpec, state: BodyState, dx: number, dz: number, dt: number): MoveResult;
  /** The walkable surface closest to `currentY` at (x, z): a query for placement, not a move. */
  surfaceHeight(x: number, z: number, currentY: number): number;
  deckStart(near: Vec2, roadId: string): (Vec2 & { y: number; yaw: number }) | undefined;
  raycastDeck(origin: TerrainHit["point"], direction: TerrainHit["point"], limit: number): TerrainHit | null;
}

export interface WalkWorldOptions {
  junctions?: readonly Junction[];
  structures?: StructureColliderSet | null;
  platforms?: readonly WalkablePlatform[];
  /** A live obstacle index kept in sync by the scene; without it one is built from `buildings`. */
  obstacles?: ObstacleIndex;
  /** The drawn road surface (collision/meshSurface); without it the analytic profiles stand in. */
  pavement?: { heightsAt(x: number, z: number): number[] } | null;
}

export function createWalkWorld(
  buildings: readonly Building[],
  roads: readonly Road[],
  decks: ReadonlyMap<string, number>,
  groundAt: GroundFn,
  streets?: StreetSurface,
  sidewalks?: Pick<SidewalkLayout, "heightAt">,
  levelled?: Pick<RoadSurface, "heightAt">,
  options: WalkWorldOptions = {}
): WalkWorld {
  const world = buildCollisionWorld(
    { buildings, roads, junctions: options.junctions, decks, groundAt, structures: options.structures, streets, sidewalks, platforms: options.platforms, levelled, pavement: options.pavement },
    options.obstacles
  );
  const queryBody: BodySpec = { ...WALKER_BODY, radius: QUERY_RADIUS_M };

  const collides = (x: number, z: number, y?: number) => {
    const ground = y ?? groundAt(x, z);
    const standing = nearestSurface(world.surfaces.stackAt(x, z, ground), ground).y;
    return bodyContacts(world, queryBody, x, z, standing, 0).length > 0;
  };

  return {
    ...world,
    collides,
    move: (body, state, dx, dz, dt) => moveBody(world, body, state, dx, dz, dt),
    deckStart(near, roadId) {
      let best: ReturnType<WalkWorld["deckStart"]>;
      let distance = Infinity;
      for (const s of world.surfaces.deckSegments) {
        if (s.roadId !== roadId) continue;
        const c = closestOnSegment(near.x, near.z, s.a, s.b);
        const gap = Math.hypot(c.x - near.x, c.z - near.z);
        const y = s.deckA + (s.deckB - s.deckA) * c.t;
        if (gap >= distance || collides(c.x, c.z, y)) continue;
        distance = gap;
        best = { x: c.x, z: c.z, y, yaw: Math.atan2(-(s.b.x - s.a.x), -(s.b.z - s.a.z)) };
      }
      return best;
    },
    raycastDeck([ox, oy, oz], [vx, vy, vz], limit) {
      let hit: TerrainHit | null = null;
      for (const s of world.surfaces.deckSegments) {
        const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
        const lengthSq = dx * dx + dz * dz;
        if (!lengthSq) continue;
        const t0 = ((ox - s.a.x) * dx + (oz - s.a.z) * dz) / lengthSq;
        const dt = (vx * dx + vz * dz) / lengthSq;
        const rise = s.deckB - s.deckA;
        const normalSpeed = vy - rise * dt;
        if (normalSpeed >= -1e-8) continue;
        const distance = (s.deckA + rise * t0 - oy) / normalSpeed;
        const t = t0 + dt * distance;
        if (distance < 0 || distance > (hit?.distance ?? limit) || t < 0 || t > 1) continue;
        const x = ox + vx * distance, z = oz + vz * distance;
        if (Math.hypot(x - (s.a.x + dx * t), z - (s.a.z + dz * t)) > s.halfWidth) continue;
        hit = { distance, point: [x, s.deckA + rise * t, z] };
      }
      return hit;
    },
    step(from, to, y) {
      const startY = y ?? nearestSurface(world.surfaces.stackAt(from.x, from.z, groundAt(from.x, from.z)), groundAt(from.x, from.z)).y;
      const moved = moveBody(world, WALKER_BODY, { x: from.x, z: from.z, y: startY, heading: Math.atan2(to.x - from.x, to.z - from.z) },
        to.x - from.x, to.z - from.z, 0.1);
      return { x: moved.state.x, z: moved.state.z };
    },
    surfaceHeight(x, z, currentY) {
      return nearestSurface(world.surfaces.stackAt(x, z, currentY), currentY).y;
    },
  };
}
