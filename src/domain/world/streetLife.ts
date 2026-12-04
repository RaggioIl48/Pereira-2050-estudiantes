import { worldFootprint } from "../geometry/footprint";
import { SeededRandom } from "../random";
import type { Area, Building, Road, Vec2 } from "../types";
import { PLAZA_BOLIVAR_AREA_ID, plazaFurnitureLayout } from "./plazaBolivar";
import { PLAZA_BOLIVAR_STREET_LIFE, PLAZA_BOLIVAR_ZONE, zoneOwning } from "./zones";
import type { ResolvedZone, ZoneStreetLife } from "./zones";
export { STREET_LIFE_RADIUS_M } from "./zones";

/**
 * Street life around Plaza de Bolívar: vegetation, furniture, pedestrians and vehicles, derived
 * from the plaza, the road network and the building outlines. Decoration, not data: it is placed
 * again from the project whenever roads, buildings or the plaza change. The vehicles and people
 * are a still snapshot, not a traffic simulation.
 */
export type PropKind =
  | "tree" | "tree_lite" | "palm" | "planter" | "bench" | "lamp" | "street_lamp" | "bin" | "bollard"
  | "shoeshine" | "flagpole" | "cart" | "person" | "person_standing" | "car" | "bus";

/** Number of variants of each prop in public/models/props/street-props.glb. */
export const PROP_VARIANTS: Record<PropKind, number> = {
  tree: 4, tree_lite: 3, palm: 3, planter: 2, bench: 2, lamp: 2, street_lamp: 1, bin: 1, bollard: 1,
  shoeshine: 1, flagpole: 1, cart: 4, person: 10, person_standing: 6, car: 8, bus: 2,
};

export interface PropInstance {
  kind: PropKind;
  variant: number;
  x: number;
  z: number;
  /** Height above the ground at (x, z). */
  lift: number;
  /** Three.js rotation.y; the prop's front is its local +X. */
  rotation: number;
  scale: number;
}

/** rotation.y that turns local +X toward the direction (dx, dz). */
export function headingRotation(dx: number, dz: number): number {
  return Math.atan2(-dz, dx);
}

function pointInPolygon(x: number, z: number, polygon: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

interface Outline {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  polygon: Vec2[];
}

/** Points every `step()` metres along a polyline, with the unit direction there. */
function* walk(points: readonly Vec2[], step: () => number, start: number): Generator<{ p: Vec2; d: Vec2 }> {
  let next = start;
  let travelled = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 1e-6) continue;
    const d = { x: (b.x - a.x) / length, z: (b.z - a.z) / length };
    while (next <= travelled + length) {
      const t = next - travelled;
      yield { p: { x: a.x + d.x * t, z: a.z + d.z * t }, d };
      next += step();
    }
    travelled += length;
  }
}

export interface StreetLifeInput {
  plaza?: Area;
  settings?: ZoneStreetLife;
  /** Centre of the plaza (the monument); the plaza grid is built around it. */
  centre: Vec2;
  roads: readonly Road[];
  buildings: readonly Building[];
  seed?: string;
}

export function streetLifeLayout({ plaza, centre, roads, buildings, settings = PLAZA_BOLIVAR_STREET_LIFE, seed = settings.seed }: StreetLifeInput): PropInstance[] {
  const rng = new SeededRandom(seed);
  const out: PropInstance[] = [];
  const plazaFurnitureVariant = settings.plazaAreaId === PLAZA_BOLIVAR_AREA_ID ? 1 : 0;
  const add = (kind: PropKind, x: number, z: number, rotation: number, lift = 0, scale = 1, variant = rng.index(PROP_VARIANTS[kind])) =>
    out.push({ kind, variant: kind === "bench" || kind === "lamp" ? plazaFurnitureVariant : variant, x, z, lift, rotation, scale });

  // Plaza grid, as in plazaFurnitureLayout: u along Carrera 7/8, v across.
  const angle = (settings.gridAngleDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const toWorld = (u: number, v: number): Vec2 => ({ x: centre.x + u * cos + v * sin, z: centre.z - u * sin + v * cos });
  const toGrid = (p: Vec2) => {
    const dx = p.x - centre.x;
    const dz = p.z - centre.z;
    return { u: dx * cos - dz * sin, v: dx * sin + dz * cos };
  };
  const inPlaza = (p: Vec2) => plaza ? pointInPolygon(p.x, p.z, plaza.polygon) : false;
  const kiosk = settings.kioskPosition;

  if (plaza) {
    // Plaza furniture: same positions as the editable plaza layout.
    const layout = plazaFurnitureLayout(plaza, centre, { gridAngleDeg: settings.gridAngleDeg, kioskPosition: kiosk });
    layout.planters.forEach((planter) => add("planter", planter.x, planter.z, planter.rotationRad));
    layout.trees.forEach((tree) =>
      add(tree.variant === "palm" ? "palm" : "tree", tree.x, tree.z, rng.uniform(0, Math.PI * 2), 0.55, tree.variant === "palm" ? 1 : 1.05)
    );
    layout.benches.forEach((bench, i) => {
      add("bench", bench.x, bench.z, bench.rotationRad);
      if (i % 2 === 0) {
        const ax = Math.cos(bench.rotationRad);
        const az = -Math.sin(bench.rotationRad);
        add("bin", bench.x + ax * 1.7, bench.z + az * 1.7, 0);
      }
    });
    layout.lamps.forEach((lamp) => add("lamp", lamp.x, lamp.z, 0));

    const grid = plaza.polygon.map(toGrid);
    const us = grid.map((g) => g.u).sort((a, b) => a - b);
    const vs = grid.map((g) => g.v).sort((a, b) => a - b);
    const [u0, u1] = [us[1] + 1.8, us[us.length - 2] - 1.8];
    const [v0, v1] = [vs[1] + 1.8, vs[vs.length - 2] - 1.8];

    // Two narrow canopies visible along Carrera 7 in C7. Positions are estimated.
    if (settings.plazaAreaId === PLAZA_BOLIVAR_AREA_ID) {
      for (const u of [-4, 4]) {
        const p = toWorld(u, -33);
        if (inPlaza(p)) add("shoeshine", p.x, p.z, angle, 0, 1, 0);
      }
    }

    // Bollards along the plaza edge, with gaps for crossings.
    plaza.polygon.forEach((a, i) => {
      const b = plaza.polygon[(i + 1) % plaza.polygon.length];
      const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const toCentre = Math.hypot(centre.x - mid.x, centre.z - mid.z) || 1;
      const inward = { x: (centre.x - mid.x) / toCentre, z: (centre.z - mid.z) / toCentre };
      const n = Math.floor(Math.hypot(b.x - a.x, b.z - a.z) / 4.5);
      for (let s = 1; s < n; s++) {
        if (s % 6 === 0 || s % 6 === 1) continue;
        add("bollard", a.x + ((b.x - a.x) * s) / n + inward.x * 0.7, a.z + ((b.z - a.z) * s) / n + inward.z * 0.7, 0);
      }
    });
    for (const v of [-3.5, 0, 3.5]) {
      const p = toWorld(u1 - 4.5, v);
      add("flagpole", p.x, p.z, angle + 0.3);
    }
    for (const [u, v] of [[-34, -6], [-35, 22], [34, -22], [5, 38], [-6, -39]]) {
      const p = toWorld(u, v);
      if (inPlaza(p)) add("cart", p.x, p.z, rng.uniform(0, Math.PI * 2));
    }

    // Pedestrians on the plaza: walkers and pairs talking.
    const planters = layout.planters;
    let placed = 0;
    for (let tries = 0; placed < settings.plazaPeople && tries < 2000; tries++) {
      const u = rng.uniform(u0, u1);
      const v = rng.uniform(v0, v1);
      const p = toWorld(u, v);
      if (Math.hypot(u, v) < 9.5 || !inPlaza(p)) continue;
      if (planters.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < 3.6)) continue;
      if (kiosk && Math.hypot(p.x - kiosk.x, p.z - kiosk.z) < 5) continue;
      const a = rng.uniform(0, Math.PI * 2);
      if (rng.next() < 0.3) {
        add("person_standing", p.x, p.z, a);
        add("person_standing", p.x + Math.cos(a) * 0.75, p.z - Math.sin(a) * 0.75, a + Math.PI);
        placed += 2;
      } else {
        add("person", p.x, p.z, a);
        placed += 1;
      }
    }
  }

  // Streets around the plaza.
  const near = (p: Vec2, r: number) => Math.hypot(p.x - centre.x, p.z - centre.z) < r;
  const outlines: Outline[] = buildings
    .filter((b) => near(b.position, settings.radiusM + 60))
    .map((b) => {
      const polygon = worldFootprint(b);
      return {
        polygon,
        minX: Math.min(...polygon.map((p) => p.x)),
        minZ: Math.min(...polygon.map((p) => p.z)),
        maxX: Math.max(...polygon.map((p) => p.x)),
        maxZ: Math.max(...polygon.map((p) => p.z)),
      };
    });
  const inBuilding = (p: Vec2, margin: number) =>
    outlines.some((o) =>
      p.x >= o.minX - margin && p.x <= o.maxX + margin && p.z >= o.minZ - margin && p.z <= o.maxZ + margin &&
      [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]].some(([dx, dz]) => pointInPolygon(p.x + dx, p.z + dz, o.polygon))
    );
  const carRoads = roads.filter((r) => r.type !== "peatonal" && !r.bridge && !r.tunnel && r.nodes.length > 1 &&
    r.nodes.some((n) => near(n.position, settings.radiusM)));
  const onRoad = (p: Vec2, margin: number) =>
    carRoads.some((r) => {
      const half = Math.max(r.width, 6) / 2 + margin;
      for (let i = 1; i < r.nodes.length; i++) {
        const a = r.nodes[i - 1].position;
        const b = r.nodes[i].position;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2));
        if (Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < half) return true;
      }
      return false;
    });

  carRoads.forEach((road, ri) => {
    const points = road.nodes.map((n) => n.position);
    const length = points.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - points[i].x, p.z - points[i].z), 0);
    if (length < 12) return;
    const half = Math.max(road.width, 6) / 2;
    for (const side of [-1, 1]) {
      for (const { p, d } of walk(points, () => rng.uniform(5, 9), rng.uniform(2, 6))) {
        const q = { x: p.x - d.z * side * (half + 1.5), z: p.z + d.x * side * (half + 1.5) };
        if (!near(q, settings.radiusM) || inPlaza(q) || inBuilding(q, 0.9) || onRoad(q, 0.5)) continue;
        const roll = rng.next();
        if (roll < 0.14 && !inBuilding(q, 2.0)) add("tree", q.x, q.z, rng.uniform(0, Math.PI * 2), 0, rng.uniform(0.65, 0.8));
        else if (roll < 0.24) add("street_lamp", q.x, q.z, 0);
        else if (roll < 0.5 && near(q, 120)) {
          const back = rng.next() < 0.5 ? 0 : Math.PI;
          add("person", q.x, q.z, headingRotation(d.x, d.z) + back + rng.uniform(-0.2, 0.2));
        }
      }
    }
    if (length < 24) return;
    const forward = ri % 2 === 0 ? points : [...points].reverse();
    const lanes = road.width >= 7 ? [forward, [...forward].reverse()] : [forward];
    const offset = road.width >= 7 ? half / 2 : 0;
    lanes.forEach((lane) => {
      const end = lane[lane.length - 1];
      for (const { p, d } of walk(lane, () => rng.uniform(9, 22), rng.uniform(11, 16))) {
        if (rng.next() < 0.35 || Math.hypot(p.x - end.x, p.z - end.z) < 12 || !near(p, settings.radiusM + 5)) continue;
        // Traffic keeps to the right: right of (dx, dz) is (-dz, dx) with x east and z south.
        const q = { x: p.x - d.z * offset, z: p.z + d.x * offset };
        const kind: PropKind = out.filter((o) => o.kind === "car" || o.kind === "bus").length % 17 === 9 && road.width >= 7 ? "bus" : "car";
        add(kind, q.x, q.z, headingRotation(d.x, d.z), 0.04);
      }
    });
  });
  return out;
}

export function layoutZoneStreetLife(
  zones: readonly ResolvedZone[],
  areas: readonly Area[],
  roads: readonly Road[],
  buildings: readonly Building[]
): PropInstance[] {
  const active = zones.filter(({ zone }) => zone.streetLife);
  const layout = ({ zone, centre }: ResolvedZone) => {
    const settings = zone.streetLife!;
    const plaza = settings.plazaAreaId ? areas.find((area) =>
      area.id === settings.plazaAreaId ||
      (zone === PLAZA_BOLIVAR_ZONE && area.type === "plaza" && /Bol[ií]var/.test(area.label ?? ""))
    ) : undefined;
    if (zone === PLAZA_BOLIVAR_ZONE && !plaza) return [];
    return streetLifeLayout({ plaza, centre, roads, buildings, settings });
  };
  if (active.length === 1) return layout(active[0]);

  const result: PropInstance[] = [];
  for (const entry of active) {
    const earlierZones = result.length;
    for (const prop of layout(entry)) {
      const owner = zoneOwning(prop, active);
      if (owner !== entry) continue;
      let overlaps = false;
      for (let i = 0; i < earlierZones && !overlaps; i++) {
        overlaps = Math.hypot(prop.x - result[i].x, prop.z - result[i].z) < 0.5;
      }
      if (!overlaps) result.push(prop);
    }
  }
  return result;
}
