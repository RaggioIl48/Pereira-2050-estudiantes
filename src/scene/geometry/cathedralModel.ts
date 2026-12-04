import type { Building, Vec2 } from "../../domain/types";
import { degToRad } from "../../domain/math";
import { CATHEDRAL_MODEL, type LandmarkModelSpec } from "../../domain/world/zones";

export { CATHEDRAL_MODEL };

/**
 * Placement of the bundled Cathedral GLB (art/plaza-bolivar/build_cathedral_unity_port.py) on the
 * editable building. The GLB is metric, its facade faces local +Z. With the default data the model
 * keeps its own size; edits scale it in proportion: width (x extent of the open-data footprint)
 * scales the nave length, depth scales the front width, height scales the elevation.
 *
 * The open-data outline also holds the parish annex to the south, so the church body sits off the
 * outline's centre: OFFSET is that shift in the model frame, measured from the footprint.
 */
export interface CathedralPlacement {
  /** Centre of the model's bounding box on the ground plane. */
  centre: Vec2;
  /** Middle of the front steps, where the ground height is sampled. */
  entrance: Vec2;
  rotationRad: number;
  /** Final size in metres (x across the front, y up, z along the nave). */
  size: [number, number, number];
  /** Metres the model's base sits below the sampled ground (scaled with the building height). */
  sink: number;
}

export function cathedralPlacement(building: Building, nativeSize: { x: number; y: number; z: number }): CathedralPlacement {
  return landmarkPlacement(building, CATHEDRAL_MODEL, nativeSize);
}

export function landmarkPlacement(
  building: Building, model: LandmarkModelSpec, nativeSize: { x: number; y: number; z: number }
): CathedralPlacement {
  const swap = model.swapFootprintAxes === true;
  const across = swap ? building.width / model.referenceWidth : building.depth / model.referenceDepth;
  const along = swap ? building.depth / model.referenceDepth : building.width / model.referenceWidth;
  const up = building.height / model.referenceHeight;
  const rotationRad = degToRad(building.rotationDeg + model.rotationDeg);
  const sin = Math.sin(rotationRad);
  const cos = Math.cos(rotationRad);
  // Local +X maps to (cos, -sin) and local +Z to (sin, cos), as Three.js rotation.y does.
  const toWorld = (x: number, z: number): Vec2 => ({
    x: building.position.x + x * cos + z * sin,
    z: building.position.z - x * sin + z * cos,
  });
  const size: [number, number, number] = [nativeSize.x * across, nativeSize.y * up, nativeSize.z * along];
  const centre = toWorld(model.offset.x * across, model.offset.z * along);
  const entrance = {
    x: centre.x + sin * size[2] * 0.5,
    z: centre.z + cos * size[2] * 0.5,
  };
  return { centre, entrance, rotationRad, size, sink: (model.baseDropM ?? 0) * up };
}
