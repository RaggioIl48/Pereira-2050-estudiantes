import type { TerrainGrid, GroundFn } from "../terrain";
import type { Junction, Road, Vec2 } from "../types";
import { GOBERNACION_SECTOR_BOUNDS, isPointInGobernacionSector } from "./gobernacionSector";

const ACTIVATION_BRIDGE_IDS = ["road_osm_74583321", "road_osm_78604350"] as const;

const COMPLEJO_1_EAST_CORRIDOR: readonly Vec2[] = [
  { x: 184.67, z: 451.35 },
  { x: 181.23, z: 474.73 },
  { x: 171.69, z: 539.5 },
  { x: 170.03, z: 550.82 },
  { x: 163.51, z: 595.07 },
  { x: 163.38, z: 613.07 },
  { x: 158.55, z: 644.29 },
  { x: 156.43, z: 667.25 },
  { x: 153.03, z: 714.74 },
];

const COMPLEJO_1_WEST_CORRIDOR: readonly Vec2[] = [
  { x: 151.37, z: 597.31 },
  { x: 151.12, z: 615.69 },
  { x: 149.12, z: 635.22 },
  { x: 145.69, z: 667.1 },
  { x: 141.91, z: 702.46 },
];

const COMPLEJO_1_ENFORCE_WEST: readonly Vec2[] = [
  { x: 151.37, z: 597.31 },
  { x: 151.12, z: 615.69 },
  { x: 149.12, z: 635.22 },
  { x: 147.6, z: 652.0 },
];

const COMPLEJO_1_ENFORCE_EAST: readonly Vec2[] = [
  { x: 171.69, z: 539.5 },
  { x: 170.03, z: 550.82 },
  { x: 163.51, z: 595.07 },
  { x: 163.38, z: 613.07 },
  { x: 158.55, z: 644.29 },
];

const COMPLEJO_2_SOUTH_CORRIDOR: readonly Vec2[] = [
  { x: 105.0, z: 832.5 },
  { x: 115.0, z: 829.0 },
  { x: 133.5, z: 826.39 },
  { x: 147.48, z: 826.85 },
  { x: 180.46, z: 830.56 },
  { x: 216.28, z: 834.57 },
];

const COMPLEJO_2_NORTH_CORRIDOR: readonly Vec2[] = [
  { x: 105.0, z: 821.0 },
  { x: 116.87, z: 817.41 },
  { x: 132.74, z: 815.2 },
  { x: 148.52, z: 816.28 },
  { x: 158.47, z: 816.96 },
  { x: 205.58, z: 822.09 },
];

const COMPLEJO_2_ENFORCE_SOUTH: readonly Vec2[] = [
  { x: 115.0, z: 829.0 },
  { x: 133.5, z: 826.39 },
  { x: 147.48, z: 826.85 },
  { x: 160.0, z: 828.2 },
];

const COMPLEJO_2_ENFORCE_NORTH: readonly Vec2[] = [
  { x: 116.87, z: 817.41 },
  { x: 132.74, z: 815.2 },
  { x: 148.52, z: 816.28 },
  { x: 158.47, z: 816.96 },
];

const COMPLEJO_3_NORTH_CORRIDOR: readonly Vec2[] = [
  { x: -290.0, z: 797.3 },
  { x: -260.2, z: 811.23 },
  { x: -248.24, z: 817.04 },
  { x: -233.97, z: 824.31 },
  { x: -217.93, z: 832.64 },
  { x: -195.0, z: 845.0 },
];

const COMPLEJO_3_SOUTH_CORRIDOR: readonly Vec2[] = [
  { x: -290.0, z: 808.5 },
  { x: -262.4, z: 821.5 },
  { x: -249.02, z: 827.87 },
  { x: -226.0, z: 840.2 },
  { x: -195.0, z: 857.0 },
];

const COMPLEJO_3_ENFORCE_NORTH: readonly Vec2[] = [
  { x: -260.2, z: 811.23 },
  { x: -248.24, z: 817.04 },
  { x: -233.97, z: 824.31 },
  { x: -222.0, z: 830.5 },
];

const COMPLEJO_3_ENFORCE_SOUTH: readonly Vec2[] = [
  { x: -262.0, z: 821.7 },
  { x: -249.02, z: 827.87 },
  { x: -222.0, z: 842.4 },
];

function smoothUnit(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function hasGobernacionSectorRoads(roads: readonly Pick<Road, "id">[]): boolean {
  return roads.some((road) => ACTIVATION_BRIDGE_IDS.includes(road.id as (typeof ACTIVATION_BRIDGE_IDS)[number]));
}

function gridOverlapsSector(grid: TerrainGrid): boolean {
  const gridMaxX = grid.minX + (grid.cols - 1) * grid.cellSize;
  const gridMaxZ = grid.minZ + (grid.rows - 1) * grid.cellSize;
  return (
    gridMaxX >= GOBERNACION_SECTOR_BOUNDS.minX &&
    grid.minX <= GOBERNACION_SECTOR_BOUNDS.maxX &&
    gridMaxZ >= GOBERNACION_SECTOR_BOUNDS.minZ &&
    grid.minZ <= GOBERNACION_SECTOR_BOUNDS.maxZ
  );
}

function distanceToPolyline(x: number, z: number, points: readonly Vec2[]): number {
  let nearest = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lengthSq)) : 0;
    nearest = Math.min(nearest, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return nearest;
}

function forEachSectorVertexInBox(
  grid: TerrainGrid,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  visit: (index: number, x: number, z: number) => void
): void {
  const x0 = Math.max(GOBERNACION_SECTOR_BOUNDS.minX, minX);
  const x1 = Math.min(GOBERNACION_SECTOR_BOUNDS.maxX, maxX);
  const z0 = Math.max(GOBERNACION_SECTOR_BOUNDS.minZ, minZ);
  const z1 = Math.min(GOBERNACION_SECTOR_BOUNDS.maxZ, maxZ);
  if (x1 < x0 || z1 < z0) return;
  const c0 = Math.max(0, Math.floor((x0 - grid.minX) / grid.cellSize));
  const c1 = Math.min(grid.cols - 1, Math.ceil((x1 - grid.minX) / grid.cellSize));
  const r0 = Math.max(0, Math.floor((z0 - grid.minZ) / grid.cellSize));
  const r1 = Math.min(grid.rows - 1, Math.ceil((z1 - grid.minZ) / grid.cellSize));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const x = grid.minX + c * grid.cellSize;
      const z = grid.minZ + r * grid.cellSize;
      if (!isPointInGobernacionSector({ x, z })) continue;
      visit(r * grid.cols + c, x, z);
    }
  }
}

function carveCorridorTrench(
  grid: TerrainGrid,
  heights: Float32Array,
  polylines: readonly (readonly Vec2[])[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  halfWidth: number,
  shoulder: number,
  profileAt: (x: number, z: number) => { targetY: number; longitudinalWeight: number }
): void {
  const reach = halfWidth + shoulder;
  forEachSectorVertexInBox(
    grid,
    bounds.minX - reach,
    bounds.maxX + reach,
    bounds.minZ - reach,
    bounds.maxZ + reach,
    (index, x, z) => {
      let dist = Infinity;
      for (const line of polylines) dist = Math.min(dist, distanceToPolyline(x, z, line));
      if (dist >= reach) return;
      const lateralWeight = dist <= halfWidth ? 1 : smoothUnit((reach - dist) / shoulder);
      const { targetY, longitudinalWeight } = profileAt(x, z);
      const weight = lateralWeight * longitudinalWeight;
      if (weight <= 0 || heights[index] <= targetY) return;
      heights[index] += (targetY - heights[index]) * weight;
    }
  );
}

/**
 * Applies localized underpass trench conditioning for the three bridge complexes in the
 * Gobernación / Parque Olaya / Av. Belalcázar sector. Strictly confined to `GOBERNACION_SECTOR_BOUNDS`
 * and activated only when the dataset includes the sector bridge network.
 */
export function applyGobernacionTerrainConditioning(grid: TerrainGrid, roads: readonly Road[]): TerrainGrid {
  if (!hasGobernacionSectorRoads(roads) || !gridOverlapsSector(grid)) return grid;
  const heights = Float32Array.from(grid.heights);

  // Complejo 1: Calle 17 underpass below Megabús (560110755) and Av. 30 de Agosto (74583504, 74583321).
  // Kept well east of Plazoleta Gobernación (x <= 76.3) and Parque Olaya (x <= -10.1), and clear
  // of the 74583321 west abutment (131.6, 653.2) and 74583504 east abutment (192.6, 546.1).
  carveCorridorTrench(
    grid,
    heights,
    [COMPLEJO_1_EAST_CORRIDOR, COMPLEJO_1_WEST_CORRIDOR],
    { minX: 138, maxX: 188, minZ: 451, maxZ: 738 },
    5.5,
    8.0,
    (_x, z) => {
      if (z < 538) {
        const u = Math.max(0, Math.min(1, (z - 451.35) / (538 - 451.35)));
        return {
          targetY: -17.28 + (-22.85 - -17.28) * u,
          longitudinalWeight: smoothUnit(u * 4),
        };
      }
      if (z <= 655) {
        return { targetY: -22.85, longitudinalWeight: 1 };
      }
      const u = Math.max(0, Math.min(1, (z - 655) / (737.3 - 655)));
      return {
        targetY: -22.85 + (-27.18 - -22.85) * u,
        longitudinalWeight: 1 - smoothUnit(Math.max(0, (z - 710) / (737.3 - 710))),
      };
    }
  );

  // Complejo 2: Av. Belalcázar (74583523 & 907982447) underpass below Calle 17 twin bridges.
  carveCorridorTrench(
    grid,
    heights,
    [COMPLEJO_2_SOUTH_CORRIDOR, COMPLEJO_2_NORTH_CORRIDOR],
    { minX: 100, maxX: 225, minZ: 810, maxZ: 838 },
    5.5,
    6.0,
    (x) => {
      if (x < 115) {
        return {
          targetY: -39.15,
          longitudinalWeight: smoothUnit((x - 100) / (115 - 100)),
        };
      }
      if (x <= 150) {
        return { targetY: -39.15, longitudinalWeight: 1 };
      }
      const u = Math.max(0, Math.min(1, (x - 150) / (225 - 150)));
      return {
        targetY: -39.15 + (-29.5 - -39.15) * u,
        longitudinalWeight: 1 - smoothUnit(Math.max(0, (x - 180) / (225 - 180))),
      };
    }
  );

  // Complejo 3: Av. Belalcázar (74583565 & 541079806) underpass below Calle 21 (78603561).
  carveCorridorTrench(
    grid,
    heights,
    [COMPLEJO_3_NORTH_CORRIDOR, COMPLEJO_3_SOUTH_CORRIDOR],
    { minX: -292, maxX: -192, minZ: 795, maxZ: 860 },
    5.5,
    5.0,
    (x) => {
      if (x < -262) {
        const w = smoothUnit((x - -290) / (-262 - -290));
        return { targetY: -42.15, longitudinalWeight: w };
      }
      if (x <= -222) {
        return { targetY: -42.15, longitudinalWeight: 1 };
      }
      const w = 1 - smoothUnit((x - -222) / (-195 - -222));
      return { targetY: -42.15, longitudinalWeight: w };
    }
  );

  return { ...grid, heights };
}

/**
 * Post-grading safety pass (for Fase 4 after `gradeTerrainToStreets`) ensuring ramp shoulders such
 * as `road_osm_74583967` near `node_74583967_0_0` never backfill the depressed underpass trenches
 * below `road_osm_74583504`, `74583321`, `560110755`, `78557468`, `78604350`, and `78603561`.
 */
export function enforceGobernacionUnderpassTrenches(grid: TerrainGrid, roads: readonly Road[]): TerrainGrid {
  if (!hasGobernacionSectorRoads(roads) || !gridOverlapsSector(grid)) return grid;
  const heights = Float32Array.from(grid.heights);

  carveCorridorTrench(
    grid,
    heights,
    [COMPLEJO_1_ENFORCE_WEST],
    { minX: 142, maxX: 162, minZ: 590, maxZ: 655 },
    4.5,
    3.5,
    () => ({ targetY: -22.55, longitudinalWeight: 1 })
  );

  carveCorridorTrench(
    grid,
    heights,
    [COMPLEJO_1_ENFORCE_EAST],
    { minX: 148, maxX: 196, minZ: 510, maxZ: 655 },
    11.0,
    5.0,
    (_x, z) => ({
      targetY: -22.95,
      longitudinalWeight: z < 524 ? smoothUnit((z - 510) / (524 - 510)) : 1,
    })
  );

  carveCorridorTrench(
    grid,
    heights,
    [COMPLEJO_2_ENFORCE_SOUTH, COMPLEJO_2_ENFORCE_NORTH],
    { minX: 115, maxX: 160, minZ: 810, maxZ: 832 },
    5.25,
    3.5,
    () => ({ targetY: -38.85, longitudinalWeight: 1 })
  );

  carveCorridorTrench(
    grid,
    heights,
    [COMPLEJO_3_ENFORCE_NORTH, COMPLEJO_3_ENFORCE_SOUTH],
    { minX: -262, maxX: -222, minZ: 810, maxZ: 840 },
    5.25,
    3.5,
    () => ({ targetY: -41.85, longitudinalWeight: 1 })
  );

  return { ...grid, heights };
}

function interpolateBridgeProfile(road: Road, startY: number, endY: number, decks: Map<string, number>): void {
  const stations = [0];
  for (let i = 1; i < road.nodes.length; i++) {
    const a = road.nodes[i - 1].position;
    const b = road.nodes[i].position;
    stations.push(stations[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
  }
  const total = stations[stations.length - 1] || 1;
  road.nodes.forEach((node, index) => {
    decks.set(node.id, startY + ((endY - startY) * stations[index]) / total);
  });
}

/**
 * Applies the contracted deck elevations and clearances for Complejo 1, 2, and 3 bridges in the
 * Gobernación sector without altering the main viaduct or any bridge outside the sector.
 */
export function applyGobernacionBridgeClearances(
  bridgeRoads: readonly Road[],
  _junctions: readonly Junction[],
  groundAt: GroundFn,
  decks: Map<string, number>,
  approaches?: ReadonlyMap<string, number>
): void {
  if (!hasGobernacionSectorRoads(bridgeRoads)) return;
  const byId = new Map(bridgeRoads.map((road) => [road.id, road]));

  const r74583321 = byId.get("road_osm_74583321");
  if (r74583321 && r74583321.nodes.length === 10) {
    const profile = [-17.6, -17.1, -16.7, -16.4, -16.4, -16.4, -16.4, -16.4, -16.45, -16.5];
    r74583321.nodes.forEach((node, i) => decks.set(node.id, profile[i]));
  }

  const r74583504 = byId.get("road_osm_74583504");
  if (r74583504 && r74583504.nodes.length === 3) {
    decks.set(r74583504.nodes[0].id, -16.3);
    decks.set(r74583504.nodes[1].id, -16.4);
    decks.set(r74583504.nodes[2].id, -16.8);
  }

  const r74584355 = byId.get("road_osm_74584355");
  if (r74584355 && r74584355.nodes.length >= 2) {
    interpolateBridgeProfile(r74584355, -16.5, -16.9, decks);
  }

  const r926279613 = byId.get("road_osm_926279613");
  if (r926279613 && r926279613.nodes.length >= 2) {
    interpolateBridgeProfile(r926279613, -16.5, -16.3, decks);
  }

  const r560110755 = byId.get("road_osm_560110755");
  if (r560110755 && r560110755.nodes.length >= 2) {
    r560110755.nodes.forEach((node) => decks.set(node.id, -16.5));
  }

  const r78557468 = byId.get("road_osm_78557468");
  if (r78557468 && r78557468.nodes.length >= 2) {
    interpolateBridgeProfile(r78557468, -32.6, -33.0, decks);
  }

  const r78604350 = byId.get("road_osm_78604350");
  if (r78604350 && r78604350.nodes.length >= 2) {
    // Node order runs south (node 0) to north (node 1).
    interpolateBridgeProfile(r78604350, -33.0, -32.4, decks);
  }

  const r78603561 = byId.get("road_osm_78603561");
  if (r78603561 && r78603561.nodes.length >= 2) {
    interpolateBridgeProfile(r78603561, -36.2, -35.8, decks);
  }

  const r511373432 = byId.get("road_osm_511373432");
  if (r511373432 && r511373432.nodes.length >= 7) {
    const start = r511373432.nodes[0];
    const end = r511373432.nodes[r511373432.nodes.length - 1];
    decks.set(start.id, approaches?.get(start.id) ?? groundAt(start.position.x, start.position.z));
    for (let i = 1; i < r511373432.nodes.length - 1; i++) {
      decks.set(r511373432.nodes[i].id, -10.3);
    }
    decks.set(end.id, approaches?.get(end.id) ?? groundAt(end.position.x, end.position.z));
  }

  const r1053157096 = byId.get("road_osm_1053157096");
  if (r1053157096 && r1053157096.nodes.length >= 8) {
    const n0 = r1053157096.nodes[0];
    decks.set(n0.id, approaches?.get(n0.id) ?? Math.max(-38.1, groundAt(n0.position.x, n0.position.z)));
    for (let i = 1; i <= 4; i++) decks.set(r1053157096.nodes[i].id, -35.8);
    for (let i = 5; i < r1053157096.nodes.length; i++) decks.set(r1053157096.nodes[i].id, -33.6);
  }

  const r1568184523 = byId.get("road_osm_1568184523");
  if (r1568184523 && r1568184523.nodes.length >= 2) {
    const n0 = r1568184523.nodes[0];
    decks.set(n0.id, approaches?.get(n0.id) ?? Math.max(-39.38, groundAt(n0.position.x, n0.position.z)));
    decks.set(r1568184523.nodes[1].id, -33.6);
  }
}
