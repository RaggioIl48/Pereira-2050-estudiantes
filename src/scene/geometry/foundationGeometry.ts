import { ShapeUtils, Vector2 } from "three";
import type { GroundFn } from "../../domain/terrain";
import type { Building, Vec2 } from "../../domain/types";
import {
  analyseFoundation, FOUNDATION_SETTINGS, orientedFootprint, steppedBottom,
  type FoundationPlan, type FoundationSettings,
} from "../../domain/geometry/foundation";

// Foundations as their own triangle list, separate from the building above (SPRINT-2): a plinth that
// follows the ground, a stepped footing, or a slab on piles. The building keeps a flat floor at
// `plan.floorY`; this geometry fills the gap down to the terrain.

export interface FoundationArrays {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** For each triangle, the index of its building in the input array. */
  owners: Uint32Array;
}

const STONE: readonly number[] = [0.5, 0.47, 0.43];
const CONCRETE: readonly number[] = [0.63, 0.62, 0.6];

function inside(polygon: readonly Vec2[], x: number, z: number): boolean {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
  }
  return hit;
}

export function buildFoundationArrays(
  buildings: readonly Building[],
  groundAt: GroundFn,
  settings: FoundationSettings = FOUNDATION_SETTINGS,
  plans?: readonly FoundationPlan[]
): FoundationArrays {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const owners: number[] = [];
  const vertex = (x: number, y: number, z: number, n: readonly number[], c: readonly number[]) => {
    positions.push(x, y, z);
    normals.push(n[0], n[1], n[2]);
    colors.push(c[0], c[1], c[2]);
  };
  /** Vertical quad a→b, outward normal n, from `top` down to the bottoms at each end. */
  const wall = (a: Vec2, b: Vec2, top: number, bottomA: number, bottomB: number, n: readonly number[], c: readonly number[], owner: number) => {
    vertex(a.x, bottomA, a.z, n, c); vertex(a.x, top, a.z, n, c); vertex(b.x, bottomB, b.z, n, c);
    vertex(b.x, bottomB, b.z, n, c); vertex(a.x, top, a.z, n, c); vertex(b.x, top, b.z, n, c);
    owners.push(owner, owner);
  };

  buildings.forEach((building, index) => {
    const plan = plans?.[index] ?? analyseFoundation(building, groundAt, settings);
    if (plan.kind === "flush") return;
    const polygon = orientedFootprint(building);
    const { floorY } = plan;
    const top = plan.kind === "piles" ? floorY : floorY + 0.02;
    const edgeNormal = (a: Vec2, b: Vec2) => {
      const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return [(b.z - a.z) / length, 0, -(b.x - a.x) / length];
    };

    if (plan.kind !== "piles") {
      // Walls along each edge, subdivided at the support points so that the base follows the ground.
      for (let s = 0; s < plan.supports.length - 1; s++) {
        const p = plan.supports[s];
        const nextOnEdge = plan.supports[s + 1]?.edge === p.edge ? plan.supports[s + 1] : plan.supports.find((q) => q.edge === (p.edge + 1) % polygon.length);
        if (p.edge < 0 || !nextOnEdge) continue;
        const n = edgeNormal(polygon[p.edge], polygon[(p.edge + 1) % polygon.length]);
        if (plan.kind === "plinth") {
          wall(p, nextOnEdge, top, p.bottom, nextOnEdge.bottom, n, STONE, index);
        } else {
          // A stepped footing keeps each run horizontal at the deeper of its two ends.
          const bottom = Math.min(steppedBottom(floorY, p.ground, settings), steppedBottom(floorY, nextOnEdge.ground, settings));
          wall(p, nextOnEdge, top, bottom, bottom, n, STONE, index);
        }
      }
      return;
    }

    // Slab: a band around the edge and its underside, then square piles down to the ground.
    const under = floorY - settings.slabM;
    polygon.forEach((a, i) => {
      const b = polygon[(i + 1) % polygon.length];
      wall(a, b, top, under, under, edgeNormal(a, b), CONCRETE, index);
    });
    const contour = polygon.map((p) => new Vector2(p.x, p.z));
    for (const [i0, i1, i2] of ShapeUtils.triangulateShape(contour, [])) {
      for (const i of [i0, i1, i2]) vertex(polygon[i].x, under, polygon[i].z, [0, -1, 0], CONCRETE);
      owners.push(index);
    }
    const piles: Vec2[] = plan.supports.filter((s) => s.edge >= 0).map((s) => ({ x: s.x, z: s.z }));
    const xs = polygon.map((p) => p.x), zs = polygon.map((p) => p.z);
    const step = settings.supportSpacingM;
    for (let x = Math.min(...xs) + step; x < Math.max(...xs); x += step) {
      for (let z = Math.min(...zs) + step; z < Math.max(...zs); z += step) {
        if (inside(polygon, x, z)) piles.push({ x, z });
      }
    }
    const h = settings.pileSizeM / 2;
    for (const p of piles) {
      // Piles on the edge are pulled inward by half their size, so they stand under the slab.
      const bottom = groundAt(p.x, p.z) - settings.sinkM;
      if (bottom >= under) continue;
      const corners: Vec2[] = [
        { x: p.x - h, z: p.z - h }, { x: p.x + h, z: p.z - h }, { x: p.x + h, z: p.z + h }, { x: p.x - h, z: p.z + h },
      ];
      const centroidX = building.position.x - p.x, centroidZ = building.position.z - p.z;
      const pull = Math.hypot(centroidX, centroidZ) || 1;
      const ox = (centroidX / pull) * h, oz = (centroidZ / pull) * h;
      const shifted = corners.map((c) => ({ x: c.x + ox, z: c.z + oz }));
      for (let i = 0; i < 4; i++) {
        const a = shifted[i], b = shifted[(i + 1) % 4];
        wall(a, b, under, bottom, bottom, edgeNormal(a, b), CONCRETE, index);
      }
    }
  });

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    owners: new Uint32Array(owners),
  };
}
