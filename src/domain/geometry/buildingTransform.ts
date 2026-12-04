import { Building } from "../types";
import { degToRad } from "../math";

export interface BuildingTransform {
  position: [number, number, number];
  rotationY: number; // in radians
  scale: [number, number, number];
}

export function computeBuildingTransform(building: Building): BuildingTransform {
  return {
    position: [building.position.x, building.height / 2, building.position.z],
    rotationY: degToRad(building.rotationDeg),
    scale: [building.width, building.height, building.depth],
  };
}
