import { Building, Vec2 } from "../types";
import { degToRad } from "../math";

export const UNIT_SQUARE: readonly Vec2[] = [
  { x: -0.5, z: -0.5 },
  { x: 0.5, z: -0.5 },
  { x: 0.5, z: 0.5 },
  { x: -0.5, z: 0.5 },
];

/** Outline in world coordinates. The rotation matches Three.js `rotation.y`. */
export function worldFootprint(building: Building): Vec2[] {
  const angle = degToRad(building.rotationDeg);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return (building.footprint ?? UNIT_SQUARE).map((p) => {
    const u = p.x * building.width;
    const v = p.z * building.depth;
    return {
      x: building.position.x + u * cos + v * sin,
      z: building.position.z - u * sin + v * cos,
    };
  });
}
