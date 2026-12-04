import { CAR_BODY, moveBody, type CollisionWorld, type MoveResult } from "./collision/body";
import type { SurfaceSample } from "./collision/surfaces";
import type { Road, Vec2 } from "./types";

// Free driving (4D): a kinematic bicycle model, enough to drive the city's streets. Heading is the
// rotation about +Y; the car faces (sin h, cos h), the +Z convention of the vehicle models. The car's
// body moves on the collision core: it stands on the walkable surfaces by its step rules and the
// city's solids stop it, at any speed (see src/domain/collision/body.ts).

export interface CarState {
  x: number;
  z: number;
  y: number;
  heading: number;
  speed: number;
  /** Vertical speed while airborne, m/s. */
  vy?: number;
  stepBudget?: number;
  support?: SurfaceSample;
}
/** throttle and steer in −1..1; steer > 0 turns left. */
export interface DriveInput { throttle: number; steer: number; brake: boolean }
export type DriveWorld = CollisionWorld;

export const CAR = {
  maxSpeed: 22, // m/s, about 80 km/h
  maxReverse: 6,
  acceleration: 4.5,
  brakeDeceleration: 9,
  rollingDrag: 0.8,
  wheelBase: 2.6,
  maxSteerRad: 0.55,
  /** Distance from the car's centre to its front bumper. */
  noseM: 2.2,
} as const;

/** Share of the angle to a wall's tangent the car turns per contact step while scraping along it. */
const WALL_ALIGN = 0.5;

export function stepCar(car: CarState, input: DriveInput, dt: number, world: DriveWorld): CarState {
  return stepCarDetailed(car, input, dt, world).state;
}

/** One control step: the new state and what the body met on the way (contacts, kerbs, falls). */
export function stepCarDetailed(car: CarState, input: DriveInput, dt: number, world: DriveWorld): { state: CarState; move: MoveResult } {
  let speed = car.speed;
  if (input.brake) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - CAR.brakeDeceleration * dt);
  else if (input.throttle !== 0) {
    // Pressing against the motion brakes first, then drives the other way.
    const against = speed !== 0 && Math.sign(input.throttle) !== Math.sign(speed);
    speed += input.throttle * (against ? CAR.brakeDeceleration : CAR.acceleration) * dt;
  } else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - CAR.rollingDrag * dt);
  speed = Math.max(-CAR.maxReverse, Math.min(CAR.maxSpeed, speed));

  const yawRate = (speed / CAR.wheelBase) * Math.tan(input.steer * CAR.maxSteerRad);
  const heading = car.heading + yawRate * dt;
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const move = moveBody(world, CAR_BODY, { x: car.x, z: car.z, y: car.y, heading, vy: car.vy, stepBudget: car.stepBudget, support: car.support },
    fx * speed * dt, fz * speed * dt, dt);
  // A solid takes away the part of the velocity that drives into it and keeps the part along it; the
  // car turns along the wall or parapet and scrapes on. Head-on, it stops. No bounce.
  let opposing = 0, normal: { nx: number; nz: number } | undefined;
  for (const c of move.contacts) {
    const into = (c.nx * fx + c.nz * fz) * Math.sign(speed);
    if (into < opposing) {
      opposing = into;
      normal = c;
    }
  }
  let newHeading = heading;
  if (normal && opposing < 0) {
    speed *= Math.max(0, 1 - opposing * opposing);
    if (opposing > -0.97) {
      // Turn toward the tangent of the solid on the side the car was already going.
      const direction = Math.sign(speed) || 1;
      const tx = fx * direction - opposing * normal.nx, tz = fz * direction - opposing * normal.nz;
      const along = Math.atan2(tx * direction, tz * direction);
      const turn = Math.atan2(Math.sin(along - heading), Math.cos(along - heading));
      newHeading = heading + turn * WALL_ALIGN;
    }
  }
  const moved = Math.hypot(move.state.x - car.x, move.state.z - car.z);
  if (move.steppedInto && moved < Math.abs(speed) * dt * 0.25) speed = 0;
  const { x, z, y, vy, stepBudget, support } = move.state;
  return { state: { x, z, y, heading: newHeading, speed, vy, stepBudget, support }, move };
}

export type DriveCamera = "chase" | "cabin" | "aerial";
export const DRIVE_CAMERAS: readonly DriveCamera[] = ["chase", "cabin", "aerial"];
export const DRIVE_CAMERA_LABELS: Record<DriveCamera, string> = { chase: "Persecución", cabin: "Cabina", aerial: "Aérea" };

/** Lateral offset of the driver's eyes from the car's centre line. */
export const DRIVER_SEAT_M = 0.36;

/** Camera position and look-at point for each vehicle camera. */
export function driveCameraPose(car: CarState, mode: DriveCamera): { position: [number, number, number]; target: [number, number, number] } {
  const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
  if (mode === "cabin") {
    // The driver's seat is on the car's local +X (the vehicle library's driver side): (cos h, −sin h).
    const sx = Math.cos(car.heading) * DRIVER_SEAT_M, sz = -Math.sin(car.heading) * DRIVER_SEAT_M;
    return {
      position: [car.x + fx * 0.3 + sx, car.y + 1.25, car.z + fz * 0.3 + sz],
      target: [car.x + fx * 20 + sx, car.y + 1.1, car.z + fz * 20 + sz],
    };
  }
  if (mode === "aerial") {
    return { position: [car.x - fx * 18, car.y + 30, car.z - fz * 18], target: [car.x + fx * 6, car.y, car.z + fz * 6] };
  }
  return { position: [car.x - fx * 9, car.y + 3.6, car.z - fz * 9], target: [car.x + fx * 6, car.y + 1.2, car.z + fz * 6] };
}

export interface DrivingStart {
  x: number;
  z: number;
  heading: number;
  roadId?: string;
  bridge?: boolean;
}

/** Where a car starts near `focus`: on the closest street centre line, heading along it. */
export function drivingStartNear(roads: readonly Road[], focus: Vec2, reachM = 150): DrivingStart | undefined {
  let best: DrivingStart | undefined;
  let bestDistance = reachM;
  for (const road of roads) {
    if (road.type === "peatonal" || road.tunnel) continue;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz;
      if (lengthSq < 1) continue;
      const t = Math.max(0, Math.min(1, ((focus.x - a.x) * dx + (focus.z - a.z) * dz) / lengthSq));
      const x = a.x + dx * t, z = a.z + dz * t;
      const d = Math.hypot(x - focus.x, z - focus.z);
      if (d < bestDistance) {
        bestDistance = d;
        best = road.bridge
          ? { x, z, heading: Math.atan2(dx, dz), roadId: road.id, bridge: true }
          : { x, z, heading: Math.atan2(dx, dz) };
      }
    }
  }
  return best;
}
