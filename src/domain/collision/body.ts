import type { ObstacleIndex } from "./obstacles";
import { roundedRectContact, type Contact } from "./shapes";
import { pickSupport, type SupportRules, type SurfaceSample, type WalkableSurfaces } from "./surfaces";

// KINEMATIC BODY CONTROLLER. A body (the driven car, the walker) moves by its own rules, not by a
// physics engine: a move is split into substeps short enough that no solid can be skipped between two
// of them (conservative advancement), each substep stands the body on a surface by its step rules, and
// solids push it out along their normal. There is no bounce and no return to an earlier position: the
// body ends where the solid let it go, sliding along it.

export interface BodySpec {
  /** Plan footprint: a rectangle of these half sizes with corners rounded by `radius`. */
  halfWidth: number;
  halfLength: number;
  radius: number;
  /** From the surface to the roof. */
  height: number;
  /** Solids lower than this above the surface are stepped over (kerbs), never collided with. */
  stepUp: number;
  snapDown: number;
  /** Steepest continuous grade the body climbs (rise / run). */
  maxGrade: number;
  /** Longest substep, metres: below the thinnest solid plus the circle diameter. */
  maxSubstepM: number;
}

/** The driven compact car: 1.9 m wide, 4.4 m long (the bumper at `CAR.noseM`). */
export const CAR_BODY: BodySpec = {
  halfWidth: 0.95,
  halfLength: 2.2,
  radius: 0.25,
  height: 1.6,
  stepUp: 0.22,
  snapDown: 0.6,
  maxGrade: 0.5,
  maxSubstepM: 0.25,
};

/** A pedestrian: a 0.3 m circle, stairs and kerbs up to 0.45 m. */
export const WALKER_BODY: BodySpec = {
  halfWidth: 0.3,
  halfLength: 0.3,
  radius: 0.3,
  height: 1.75,
  stepUp: 0.45,
  snapDown: 0.6,
  maxGrade: 1,
  maxSubstepM: 0.15,
};

export interface BodyState {
  x: number;
  z: number;
  y: number;
  heading: number;
  /** Vertical speed while falling, m/s (0 on the ground). */
  vy?: number;
  /** Rise budget for kerbs, refilled with distance (internal). */
  stepBudget?: number;
  support?: SurfaceSample;
}

export interface CollisionWorld {
  obstacles: ObstacleIndex;
  surfaces: WalkableSurfaces;
}

export interface MoveResult {
  state: BodyState;
  /** Contacts with solids during the move, deepest first per substep. */
  contacts: Contact[];
  /** The surface ahead was too high or too steep: the move stopped against it. */
  steppedInto: boolean;
  airborne: boolean;
  substeps: number;
}

const GRAVITY = 9.81;
const RESOLVE_PASSES = 4;
const SKIN_M = 0.002;

/** Contacts of the body's footprint at (x, z) with the solids that overlap its vertical extent at `y`. */
export function bodyContacts(world: CollisionWorld, body: BodySpec, x: number, z: number, y: number, heading: number): Contact[] {
  const reach = Math.hypot(body.halfWidth, body.halfLength);
  const candidates = world.obstacles.query(
    { minX: x - reach, minZ: z - reach, maxX: x + reach, maxZ: z + reach },
    y + body.stepUp, y + body.height
  );
  const contacts: Contact[] = [];
  if (candidates.length === 0) return contacts;
  const footprint = {
    x, z, heading,
    innerHalfWidth: Math.max(0, body.halfWidth - body.radius),
    innerHalfLength: Math.max(0, body.halfLength - body.radius),
    radius: body.radius,
  };
  for (const o of candidates) {
    const c = roundedRectContact(footprint, o.shape);
    if (c) contacts.push({ ...c, obstacleId: o.id, kind: o.kind });
  }
  return contacts;
}

/** Moves a body by (dx, dz) over `dt` seconds, keeping its heading. */
export function moveBody(world: CollisionWorld, body: BodySpec, start: BodyState, dx: number, dz: number, dt: number): MoveResult {
  const distance = Math.hypot(dx, dz);
  const substeps = Math.max(1, Math.ceil(distance / body.maxSubstepM));
  const sx = dx / substeps, sz = dz / substeps, sdt = dt / substeps;
  const rules: SupportRules = { stepUp: body.stepUp, snapDown: body.snapDown };
  let { x, z, y } = start;
  let vy = start.vy ?? 0;
  let budget = start.stepBudget ?? body.stepUp;
  let support = start.support;
  const contacts: Contact[] = [];
  let steppedInto = false;
  let airborne = vy !== 0;

  // The surface at (px, pz) if the body can get onto it from where it stands, else "blocked".
  const reachable = (px: number, pz: number, run: number) => {
    const pick = pickSupport(world.surfaces.stackAt(px, pz, y), y, rules);
    if (pick.status !== "ground" || airborne) return { pick, spend: 0 };
    const excess = pick.sample.y - y - body.maxGrade * run;
    // Above the grade a body climbs, only a kerb's worth, spent and refilled with distance.
    if (excess > budget) return { pick: { status: "blocked", sample: pick.sample } as const, spend: 0 };
    return { pick, spend: Math.max(0, excess) };
  };

  for (let i = 0; i < substeps; i++) {
    let tx = x + sx, tz = z + sz;
    const run = Math.hypot(sx, sz);
    // 1. Stand on the surface ahead, if the body can get onto it; against a kerb too high or a slope
    // too steep, slide along it on one axis, or stay.
    let { pick, spend } = reachable(tx, tz, run);
    if (pick.status === "blocked") {
      steppedInto = true;
      const axes = [
        { tx: x + sx, tz: z, run: Math.abs(sx) },
        { tx: x, tz: z + sz, run: Math.abs(sz) },
      ].sort((a, b) => b.run - a.run);
      const slide = axes.map((axis) => ({ axis, ...reachable(axis.tx, axis.tz, axis.run) }))
        .find((option) => option.axis.run > 1e-6 && option.pick.status !== "blocked");
      if (slide) {
        ({ pick, spend } = slide);
        tx = slide.axis.tx;
        tz = slide.axis.tz;
      } else {
        tx = x;
        tz = z;
        pick = pickSupport(world.surfaces.stackAt(x, z, y), y, rules);
        spend = 0;
      }
    }
    budget = Math.min(body.stepUp, budget - spend + run * body.stepUp * 0.5);
    let ny = y;
    if (pick.status === "ground" && !(airborne && pick.sample.y < y - 0.02)) {
      ny = pick.sample.y;
      vy = 0;
      airborne = false;
      support = pick.sample;
    } else if (pick.status !== "blocked") {
      // A fall: gravity, landing on the highest surface under the body.
      vy -= GRAVITY * sdt;
      ny = Math.max(pick.sample.y, y + vy * sdt);
      airborne = ny > pick.sample.y + 1e-6;
      if (!airborne) {
        vy = 0;
        support = pick.sample;
      }
    }
    // 2. Solids push the body out along their normals; it slides instead of stopping dead.
    for (let pass = 0; pass < RESOLVE_PASSES; pass++) {
      const found = bodyContacts(world, body, tx, tz, ny, start.heading);
      if (found.length === 0) break;
      let deepest = found[0];
      for (const c of found) if (c.depth > deepest.depth) deepest = c;
      tx += deepest.nx * (deepest.depth + SKIN_M);
      tz += deepest.nz * (deepest.depth + SKIN_M);
      if (pass === 0) contacts.push(deepest);
    }
    // The push may have moved it off what it stood on: settle again where it ended.
    if ((tx !== x + sx || tz !== z + sz) && !airborne) {
      const settle = pickSupport(world.surfaces.stackAt(tx, tz, ny), ny, rules);
      if (settle.status === "ground") {
        ny = settle.sample.y;
        support = settle.sample;
      }
    }
    x = tx;
    z = tz;
    y = ny;
  }
  return { state: { x, z, y, heading: start.heading, vy, stepBudget: budget, support }, contacts, steppedInto, airborne, substeps };
}
