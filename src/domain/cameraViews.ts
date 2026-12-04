import type { Road, Vec2 } from "./types";

// The three cameras of the city (4A) share one focus: the point the current view looks at or stands
// on. A new view starts there instead of at its default framing.

export type CameraView = "orbit" | "top" | "walk" | "drive";

/** Oblique offset of the orbit camera from its focus, in metres (south-west, above). */
export const ORBIT_OFFSET: readonly [number, number, number] = [-170, 210, 230];
/** Top view scale when it opens on a focus: about 850 m across a 1280 px canvas. */
export const TOP_FOCUS_ZOOM = 1.5;
/** A view only reports a new focus after moving at least this far. */
export const FOCUS_STEP_M = 2;

export function orbitPoseFor(focus: Vec2, groundY: number): { position: [number, number, number]; target: [number, number, number] } {
  return {
    position: [focus.x + ORBIT_OFFSET[0], groundY + ORBIT_OFFSET[1], focus.z + ORBIT_OFFSET[2]],
    target: [focus.x, groundY, focus.z],
  };
}

const KEY_VIEWS: Record<string, CameraView> = { Digit1: "orbit", Digit2: "top", Digit3: "walk", Digit4: "drive" };

/**
 * The view Shift + 1..4 selects, unless typed into a form field. Plain 1..4 choose the editing tools
 * (SceneCanvas), so the cameras use Shift, whose key is a symbol and never a tool digit.
 */
export function viewForKey(code: string, target: { tagName?: string; isContentEditable?: boolean } | null, shift = true): CameraView | undefined {
  if (!shift) return undefined;
  const tag = target?.tagName?.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return undefined;
  return KEY_VIEWS[code];
}

/**
 * Where a walker opening on `focus` stands: the closest point of a street centre line within `reachM`,
 * so that they start on the pavement looking at the focus instead of against a wall.
 */
export function streetStartNear(roads: readonly Road[], focus: Vec2, reachM = 80): Vec2 | undefined {
  let best: Vec2 | undefined;
  let bestDistance = reachM;
  for (const road of roads) {
    if (road.bridge || road.tunnel) continue;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      if (Math.min(a.x, b.x) - reachM > focus.x || Math.max(a.x, b.x) + reachM < focus.x
        || Math.min(a.z, b.z) - reachM > focus.z || Math.max(a.z, b.z) + reachM < focus.z) continue;
      const dx = b.x - a.x, dz = b.z - a.z, lengthSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((focus.x - a.x) * dx + (focus.z - a.z) * dz) / lengthSq));
      const p = { x: a.x + dx * t, z: a.z + dz * t };
      const d = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (d < bestDistance) {
        bestDistance = d;
        best = p;
      }
    }
  }
  return best;
}

/** Camera yaw (rotation about Y, YXZ order) that looks from `from` toward `to`. */
export function yawToward(from: Vec2, to: Vec2): number {
  return Math.atan2(-(to.x - from.x), -(to.z - from.z));
}

export function focusMoved(previous: Vec2 | null, next: Vec2): boolean {
  return !previous || Math.hypot(previous.x - next.x, previous.z - next.z) >= FOCUS_STEP_M;
}
