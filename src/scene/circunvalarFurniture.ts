import type { Area } from "../domain/types";
import type { PropInstance } from "../domain/world/streetLife";
import corridor from "../domain/world/circunvalar.json";
import { pointInPolygon } from "./geometry/facadeKit/facades";

export function circunvalarFurniture(areas: readonly Area[]): PropInstance[] {
  const result: PropInstance[] = [];
  for (const park of corridor.parks) {
    const area = areas.find((a) => a.id === park.id);
    if (!area) continue;
    for (const p of park.amenities) {
      if (p.type !== "bench" && p.type !== "waste_basket") continue;
      if (!pointInPolygon(p.x, p.z, area.polygon)) continue;
      result.push({
        kind: p.type === "bench" ? "bench" : "bin",
        x: p.x,
        z: p.z,
        variant: 0,
        lift: 0,
        rotation: 0,
        scale: 1,
      });
    }
  }
  return result;
}
