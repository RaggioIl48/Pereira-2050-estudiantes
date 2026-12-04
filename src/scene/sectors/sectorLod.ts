import type { SectorBox } from "./sectorGrid";

/**
 * Level of a sector for the current camera (SECTORES-1):
 * - `near`: every material group is drawn.
 * - `far`: the groups listed as fine detail are left out (for roads: the embankments).
 * - `hidden`: the whole sector lies beyond the end of the fog, where every pixel it could cover is
 *   already the plain fog colour, so it is not drawn at all.
 */
export type SectorLevel = "near" | "far" | "hidden";

export interface SectorLodPolicy {
  /** Distance from which a sector is drawn at its `far` level; null keeps every sector `near`. */
  farFrom: number | null;
  /** Camera-space depth of the end of the fog; null never hides. */
  hideBeyond: number | null;
  /** Relative margin around each threshold, so a sector at the edge does not flicker. */
  hysteresis: number;
}

/** Distance from a point to the nearest point of an axis-aligned box (0 inside it). */
export function boxDistance(box: SectorBox, x: number, y: number, z: number): number {
  const dx = Math.max(box.min[0] - x, 0, x - box.max[0]);
  const dy = Math.max(box.min[1] - y, 0, y - box.max[1]);
  const dz = Math.max(box.min[2] - z, 0, z - box.max[2]);
  return Math.hypot(dx, dy, dz);
}

/**
 * The detail level uses the nearest distance. Fog uses the nearest camera-space depth and
 * restores the cell as soon as fog can reveal it.
 */
export function sectorLevel(distance: number, fogDepth: number, policy: SectorLodPolicy, previous: SectorLevel = "near"): SectorLevel {
  const { farFrom, hideBeyond, hysteresis: h } = policy;
  const beyond = (threshold: number | null, wasBeyond: boolean) =>
    threshold !== null && distance > threshold * (wasBeyond ? 1 - h : 1 + h);
  if (hideBeyond !== null && fogDepth > hideBeyond * (previous === "hidden" ? 1 : 1 + h)) return "hidden";
  if (beyond(farFrom, previous === "far" || previous === "hidden")) return "far";
  return "near";
}
