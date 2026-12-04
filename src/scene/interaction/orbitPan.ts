import { Vec2, WorldBounds } from "../../domain/types";
import { clamp } from "../../domain/math";

/** A horizontal shift to apply to both the camera and its orbit target. */
export function orbitPan(
  camera: Vec2, target: Vec2, forward: number, strafe: number, distance: number, bounds: WorldBounds
): Vec2 {
  const dx = target.x - camera.x;
  const dz = target.z - camera.z;
  const heading = Math.hypot(dx, dz);
  const fx = heading > 1e-6 ? dx / heading : 0;
  const fz = heading > 1e-6 ? dz / heading : -1;
  const step = distance / (Math.hypot(forward, strafe) || 1);
  return {
    x: clamp(target.x + (fx * forward - fz * strafe) * step, bounds.minX, bounds.maxX) - target.x,
    z: clamp(target.z + (fz * forward + fx * strafe) * step, bounds.minZ, bounds.maxZ) - target.z,
  };
}
