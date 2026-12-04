import type { UrbanProject, Vec2 } from "./types";
import { getWorldBounds } from "./bounds";
import { worldFootprint } from "./geometry/footprint";

/** Closest two planted trees may stand: a crown is about 3 m wide, so closer ones would merge into one. */
export const TREE_SPACING_M = 3;
/** A river is painted about 16 m wide and a stream 5 m (see Ground.tsx); trees keep off the water itself. */
const WATERWAY_HALF_WIDTH_M: Record<string, number> = { river: 8, stream: 2.5 };

export type PlacementProblem = "fuera" | "edificio" | "calzada" | "agua" | "cerca";

export type PlacementCheck = { ok: true } | { ok: false; reason: PlacementProblem; message: string };

const MESSAGES: Record<PlacementProblem, string> = {
  fuera: "Ese punto está fuera de la ciudad.",
  edificio: "Ahí hay un edificio. Elige un espacio libre.",
  calzada: "Ahí pasan los vehículos. Planta el árbol en el andén o en un espacio verde.",
  agua: "Ahí hay agua. Elige tierra firme.",
  cerca: "Ya hay un árbol aquí. Déjale espacio para que crezca.",
};

const refuse = (reason: PlacementProblem): PlacementCheck => ({ ok: false, reason, message: MESSAGES[reason] });

function pointInPolygon(point: Vec2, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > point.z !== b.z > point.z && point.x < ((b.x - a.x) * (point.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

/** Whether a point is within `reach` of a polyline. Segments whose box is farther away are skipped without any arithmetic. */
function isWithinOfPolyline<P>(p: Vec2, points: readonly P[], position: (point: P) => Vec2, reach: number): boolean {
  for (let i = 1; i < points.length; i++) {
    const a = position(points[i - 1]);
    const b = position(points[i]);
    if (p.x < Math.min(a.x, b.x) - reach || p.x > Math.max(a.x, b.x) + reach) continue;
    if (p.z < Math.min(a.z, b.z) - reach || p.z > Math.max(a.z, b.z) + reach) continue;
    if (distanceToSegment(p, a, b) <= reach) return true;
  }
  return false;
}

/**
 * Whether a tree may be planted at a point. The point is what the student clicked on the terrain, so the
 * rules only ask what would look absurd: inside a building, on the carriageway, in water, outside the city
 * or on top of another planted tree. Bridge and tunnel roads are not ground, so they never block.
 */
export function checkTreePlacement(project: UrbanProject, point: Vec2): PlacementCheck {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) return refuse("fuera");
  const bounds = getWorldBounds(project);
  if (point.x < bounds.minX || point.x > bounds.maxX || point.z < bounds.minZ || point.z > bounds.maxZ) return refuse("fuera");

  for (const building of project.buildings) {
    // Cheap rejection first: half the diagonal never exceeds half of width plus depth, and this runs for every building.
    const reach = (building.width + building.depth) / 2 + 1;
    if (Math.abs(building.position.x - point.x) > reach || Math.abs(building.position.z - point.z) > reach) continue;
    if (pointInPolygon(point, worldFootprint(building))) return refuse("edificio");
  }

  for (const road of project.roads) {
    if (road.bridge || road.tunnel) continue;
    if (isWithinOfPolyline(point, road.nodes, (node) => node.position, road.width / 2)) return refuse("calzada");
  }

  for (const area of project.areas) {
    if (area.type === "agua" && pointInPolygon(point, area.polygon)) return refuse("agua");
  }
  for (const waterway of project.waterways ?? []) {
    const half = WATERWAY_HALF_WIDTH_M[waterway.kind] ?? 2.5;
    if (isWithinOfPolyline(point, waterway.points, (p) => p, half)) return refuse("agua");
  }

  for (const prop of project.props ?? []) {
    if (Math.hypot(prop.position.x - point.x, prop.position.z - point.z) < TREE_SPACING_M) return refuse("cerca");
  }
  return { ok: true };
}

/** Element ids are lower-case words joined by dashes, as in the urban-elements catalog. */
export const ELEMENT_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/;
