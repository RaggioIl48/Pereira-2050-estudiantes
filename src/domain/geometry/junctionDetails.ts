import type { GroundFn } from "../terrain";
import type { Road, Vec2 } from "../types";
import { approachPoint, type JunctionPavement } from "./junctionPavement";
import type { SurfacePoint } from "./pilotPavement";
import { sampleRoad } from "./roadMesh";
import { footprintClearance } from "./streetSection";
import { appendStreetPatchQuad, sidewalkHeight, type PilotSidewalks } from "./pilotSidewalks";

const APPROACH_FADE_M = 3;
const SIDEWALK_M = 1.45;
const VERGE_M = 0.8;

interface BandRow {
  point: SurfacePoint;
  width: number;
}

function interpolate(a: SurfacePoint, b: SurfacePoint, fraction: number): SurfacePoint {
  return {
    x: a.x + (b.x - a.x) * fraction,
    y: a.y + (b.y - a.y) * fraction,
    z: a.z + (b.z - a.z) * fraction,
  };
}

interface BandFrame extends BandRow {
  normal: Vec2;
}

function framePath(path: readonly BandRow[]): BandFrame[] {
  const frames = path.map((row, index) => {
    const { point } = row;
    const previous =
      index > 0 ? outward(path[index - 1].point, point) : outward(point, path[1].point);
    const next = index + 1 < path.length ? outward(point, path[index + 1].point) : previous;
    const scale = Math.max(0.25, 1 + previous.x * next.x + previous.z * next.z);
    return {
      ...row,
      normal: { x: (previous.x + next.x) / scale, z: (previous.z + next.z) / scale },
    };
  });
  // Confine each band to its two end cross-sections. At an inside corner, widening past either
  // cross-section reverses the outside edge and folds the adjoining sidewalk and verge.
  const limit = (boundary: BandFrame, other: BandFrame) => {
    const { point, normal } = boundary;
    const base = normal.x * (other.point.z - point.z) - normal.z * (other.point.x - point.x);
    const shift = normal.x * other.normal.z - normal.z * other.normal.x;
    if (base * shift < 0) {
      other.width = Math.min(other.width, (0.85 * Math.abs(base / shift)) / (SIDEWALK_M + VERGE_M));
    }
  };
  for (let i = 1; i < frames.length; i++) {
    limit(frames[i - 1], frames[i]);
    limit(frames[i], frames[i - 1]);
  }
  // Interpolate the capped displacement, so in-between rows stay within the joined strip.
  return frames.map(({ point, width, normal }) => ({
    point,
    width,
    normal: { x: normal.x * width, z: normal.z * width },
  }));
}

function subdivide(path: readonly BandFrame[]): BandFrame[] {
  const rows = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(b.point.x - a.point.x, b.point.z - a.point.z) / 0.5)
    );
    for (let j = 1; j < steps; j++) {
      const fraction = j / steps;
      rows.push({
        point: interpolate(a.point, b.point, fraction),
        width: a.width + (b.width - a.width) * fraction,
        normal: {
          x: a.normal.x + (b.normal.x - a.normal.x) * fraction,
          z: a.normal.z + (b.normal.z - a.normal.z) * fraction,
        },
      });
    }
    rows.push(b);
  }
  return rows;
}

function nearbyFootpaths(roads: readonly Road[], center: Vec2, radius: number): Vec2[][] {
  const polygons: Vec2[][] = [];
  for (const road of roads) {
    if (road.type !== "peatonal" || road.bridge || road.tunnel) continue;
    const close = (point: Vec2) =>
      Math.hypot(point.x - center.x, point.z - center.z) <= radius + road.width;
    if (!road.nodes.some(({ position }) => close(position))) continue;
    const samples = sampleRoad(road, new Map());
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1],
        b = samples[i];
      if (!close(a) && !close(b)) continue;
      const offset = (sample: typeof a, side: number) => ({
        x: sample.x + (sample.nx * side * road.width) / 2,
        z: sample.z + (sample.nz * side * road.width) / 2,
      });
      polygons.push([offset(a, -1), offset(a, 1), offset(b, 1), offset(b, -1)]);
    }
  }
  return polygons;
}

function outward(a: Vec2, b: Vec2): Vec2 {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: (b.z - a.z) / length, z: (a.x - b.x) / length };
}

type Arm = JunctionPavement["junctions"][number]["arms"][number];

function approach(arm: Arm, side: number) {
  const direction = arm.atStart ? 1 : -1;
  const { stations } = arm.profile;
  const rows = [{ point: side > 0 ? arm.high : arm.low, width: 1 }];
  for (let i = arm.cut + direction; i >= 0 && i < stations.length; i += direction) {
    const distance = Math.abs(stations[i] - stations[arm.cut]);
    const target = approachPoint(arm, i, side);
    if (distance >= APPROACH_FADE_M) {
      const previous = rows.at(-1)!;
      const previousDistance = Math.abs(stations[i - direction] - stations[arm.cut]);
      const t = (APPROACH_FADE_M - previousDistance) / (distance - previousDistance);
      rows.push({ point: interpolate(previous.point, target, t), width: 0 });
      break;
    }
    rows.push({ point: target, width: 1 - distance / APPROACH_FADE_M });
  }
  rows[rows.length - 1].width = 0;
  return rows;
}

/** Three bands share their entire corner edge. On the approaches they taper into the existing street. */
export function buildJunctionDetails(
  plan: JunctionPavement,
  groundAt: GroundFn,
  roads: readonly Road[]
): PilotSidewalks {
  const patches = {
    curb: { positions: [], uvs: [] },
    concrete: { positions: [], uvs: [] },
    verge: { positions: [], uvs: [] },
  };
  const extents: { position: Vec2; radius: number }[] = [];
  for (const { arms, corners, position } of plan.junctions) {
    const radius =
      Math.max(
        ...arms.flatMap(({ low, high }) =>
          [low, high].map((point) => Math.hypot(point.x - position.x, point.z - position.z))
        )
      ) +
      APPROACH_FADE_M +
      SIDEWALK_M +
      VERGE_M +
      1;
    extents.push({ position, radius });
    const footpaths = nearbyFootpaths(roads, position, radius);
    for (let i = 0; i < arms.length; i++) {
      const a = arms[i],
        b = arms[(i + 1) % arms.length];
      const corner = corners[i];
      const rowsA = approach(a, 1).reverse(),
        rowsB = approach(b, -1);
      // When a road is removed, a gap can open to one side. Taper each exposed approach.
      const paths = corner.length
        ? [[...rowsA, ...corner.slice(1, -1).map((point) => ({ point, width: 1 })), ...rowsB]]
        : [rowsA, rowsB];
      if (!corner.length) {
        rowsA.at(-1)!.width = 0;
        rowsB[0].width = 0;
      }
      for (const path of paths) {
        const rows = subdivide(framePath(path)).map(({ point, width, normal }) => {
          const { x: nx, z: nz } = normal;
          const clearance = Math.min(
            Infinity,
            ...footpaths.map((polygon) => footprintClearance(point, polygon))
          );
          // Half-metre rows keep the intervening quads clear as the available width changes.
          const room = Math.max(0, clearance - 0.3) / Math.max(0.01, Math.hypot(nx, nz));
          const available = Math.min(1, room / (SIDEWALK_M + VERGE_M));
          const fade = available * width;
          const at = (offset: number, lift: number): SurfacePoint => ({
            x: point.x + nx * offset * available,
            z: point.z + nz * offset * available,
            y: point.y + lift * fade,
          });
          const inner = point,
            gutter = at(0.27, 0),
            lip = at(0.27, 0.13),
            curb = at(0.43, 0.13);
          const sidewalk = at(SIDEWALK_M, 0.13),
            toe = at(SIDEWALK_M + VERGE_M, 0);
          toe.y += (groundAt(toe.x, toe.z) - 0.04 - toe.y) * fade;
          return { inner, gutter, lip, curb, sidewalk, toe };
        });
        for (let j = 1; j < rows.length; j++) {
          const from = rows[j - 1],
            to = rows[j];
          appendStreetPatchQuad(patches.curb, from.inner, from.gutter, to.inner, to.gutter);
          appendStreetPatchQuad(patches.curb, from.gutter, from.lip, to.gutter, to.lip, true);
          appendStreetPatchQuad(patches.curb, from.lip, from.curb, to.lip, to.curb);
          appendStreetPatchQuad(patches.concrete, from.curb, from.sidewalk, to.curb, to.sidewalk);
          appendStreetPatchQuad(patches.verge, from.sidewalk, from.toe, to.sidewalk, to.toe);
        }
      }
    }
  }
  const height = sidewalkHeight(patches.concrete.positions);
  return {
    patches,
    heightAt: (x, z) =>
      extents.some(({ position, radius }) => Math.hypot(x - position.x, z - position.z) <= radius)
        ? height(x, z)
        : undefined,
  };
}
