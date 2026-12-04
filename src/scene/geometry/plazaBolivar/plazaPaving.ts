import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from "three";
import { ROAD_SURFACE_OFFSET_M, sampleRoad } from "../../../domain/geometry/roadMesh";
import type { GroundFn } from "../../../domain/terrain";
import type { Area, Road, Vec2 } from "../../../domain/types";

const BORDER_ROADS = new Set([
  "road_osm_402784713", "road_osm_756011332", "road_osm_756011331", "road_osm_402784718",
  "road_osm_402784717", "road_osm_402784714", "road_osm_755997615",
]);

export function buildPlazaPaving(plaza: Area, roads: readonly Road[], groundAt: GroundFn): BufferGeometry {
  const positions: number[] = [];
  const styles: number[] = [];
  type Point = [number, number, number];
  const point = (x: number, z: number, lift: number): Point => [x, groundAt(x, z) + lift, z];
  const triangle = (a: Point, b: Point, c: Point, style: number) => {
    const normalY = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (Math.abs(normalY) < 0.000001) return;
    positions.push(...a, ...(normalY > 0 ? b : c), ...(normalY > 0 ? c : b));
    styles.push(style, style, style);
  };
  const face = (a: Point, b: Point, c: Point, d: Point, style: number) => {
    triangle(a, b, c, style);
    triangle(c, b, d, style);
  };

  const contour = plaza.polygon.map(({ x, z }) => new Vector2(x, z));
  const ground = contour.map(({ x, y }) => point(x, y, 0.025));
  for (const [a, b, c] of ShapeUtils.triangulateShape(contour, [])) {
    triangle(ground[a], ground[b], ground[c], 0);
  }

  const noDecks = new Map<string, number>();
  const segments = roads.filter((road) => BORDER_ROADS.has(road.id) && !road.bridge && !road.tunnel)
    .map((road) => ({ road, samples: sampleRoad(road, noDecks) }))
    .filter(({ samples }) => samples.length >= 2);
  const ends = segments.flatMap(({ road, samples }) => [
    { id: road.id, width: road.width, point: samples[0], inward: samples[1] },
    { id: road.id, width: road.width, point: samples.at(-1)!, inward: samples.at(-2)! },
  ]);
  const tangent = ({ point, inward }: (typeof ends)[number]) => {
    const length = Math.hypot(inward.x - point.x, inward.z - point.z);
    return { x: (inward.x - point.x) / length, z: (inward.z - point.z) / length };
  };
  const joinsMidblock = (end: (typeof ends)[number]) => {
    const adjacent = ends.filter(({ id, point }) => id !== end.id &&
      Math.hypot(point.x - end.point.x, point.z - end.point.z) < 0.08);
    if (adjacent.length !== 1 || Math.abs(adjacent[0].width - end.width) > 0.08) return false;
    const a = tangent(end);
    const b = tangent(adjacent[0]);
    return a.x * b.x + a.z * b.z < -0.98;
  };

  for (const [index, { road, samples }] of segments.entries()) {
    const joinsStart = joinsMidblock(ends[index * 2]);
    const joinsEnd = joinsMidblock(ends[index * 2 + 1]);

    const distances = [0];
    for (let i = 1; i < samples.length; i++) {
      distances.push(distances[i - 1] + Math.hypot(samples[i].x - samples[i - 1].x, samples[i].z - samples[i - 1].z));
    }
    const length = distances.at(-1)!;
    for (const side of [-1, 1]) {
      const rows = samples.map((sample, i) => {
        const distanceToEnd = Math.min(joinsStart ? Infinity : distances[i], joinsEnd ? Infinity : length - distances[i]);
        // Let the intersecting carriageway clear the corner before the curb begins.
        const taper = Math.max(0, Math.min(1, (distanceToEnd - 9) / 4));
        const edge = road.width / 2;
        const at = (offset: number, lift: number) => point(
          sample.x + sample.nx * (edge + offset) * side,
          sample.z + sample.nz * (edge + offset) * side,
          lift
        );
        const sidewalkLift = ROAD_SURFACE_OFFSET_M + 0.04 * taper;
        return [
          at(0, ROAD_SURFACE_OFFSET_M),
          at(0.18 * taper, sidewalkLift),
          at(1.95 * taper, sidewalkLift),
          at(2.65 * taper, 0.03),
        ];
      });
      for (let i = 1; i < rows.length; i++) {
        const previous = rows[i - 1];
        const current = rows[i];
        face(previous[0], previous[1], current[0], current[1], 2);
        face(previous[1], previous[2], current[1], current[2], 1);
        face(previous[2], previous[3], current[2], current[3], 1);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("pavingStyle", new Float32BufferAttribute(styles, 1));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildPlazaContactShadows(
  sources: readonly { point: Vec2; radius: number; opacity: number }[],
  groundAt: GroundFn
): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const segments = 16;

  for (const { point, radius, opacity } of sources) {
    const start = positions.length / 3;
    const centerX = point.x + radius * 0.55;
    const centerZ = point.z - radius * 0.25;
    positions.push(centerX, groundAt(centerX, centerZ) + 0.037, centerZ);
    colors.push(0.075, 0.059, 0.037, opacity);
    for (let i = 0; i < segments; i++) {
      const angle = i * Math.PI * 2 / segments;
      const x = centerX + Math.cos(angle) * radius * 1.22;
      const z = centerZ + Math.sin(angle) * radius * 0.85;
      positions.push(x, groundAt(x, z) + 0.037, z);
      colors.push(0.075, 0.059, 0.037, 0);
      indices.push(start, start + 1 + (i + 1) % segments, start + 1 + i);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}
