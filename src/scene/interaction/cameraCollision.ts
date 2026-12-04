import { Box3, Sphere, Triangle, Vector3, type Object3D } from "three";
import { Octree } from "three/examples/jsm/math/Octree.js";
import { buildingSource } from "../../domain/collision/cityObstacles";
import type { IndexedObstacle, ObstacleIndex } from "../../domain/collision/obstacles";
import { circleContact } from "../../domain/collision/shapes";

const QUERY_SPAN_M = 12;
const SKIN_M = 0.002;

export const ORBIT_NEAR_M = 0.25;
type CameraFloor = (x: number, z: number, eyeY: number) => number;

/** Enclose the near plane, including its corners on a wide viewport. */
export function cameraClearance(near: number, fov: number, aspect: number): number {
  const halfHeight = near * Math.tan(fov * Math.PI / 360);
  return Math.hypot(near, halfHeight, aspect * halfHeight) + 0.04;
}

// Authored landmark envelopes can differ from OSM, especially above a podium or at a recessed
// entrance. Index only the opted-in landmark exteriors, once per placement, with no LOD meshes.
const landmarkSurfaces = new Map<string, Octree>();
let surfaceVersion = 0;

export function cameraSurfaceVersion(): number {
  return surfaceVersion;
}

export function registerCameraLandmark(id: string, exterior: Object3D): () => void {
  const source = buildingSource(id);
  const tree = new Octree().fromGraphNode(exterior);
  landmarkSurfaces.set(source, tree);
  surfaceVersion++;
  return () => {
    if (landmarkSurfaces.get(source) !== tree) return;
    landmarkSurfaces.delete(source);
    surfaceVersion++;
  };
}

/** Reuses the physics grid for ordinary solids, plus a local triangle query at an authored facade. */
export function createCameraSweep() {
  const stepStart = new Vector3();
  const stepGoal = new Vector3();
  const offset = new Vector3();
  const chunkDelta = new Vector3();
  const closest = new Vector3();
  const push = new Vector3();
  const bounds = new Box3();
  const sphere = new Sphere();
  const triangles: Triangle[] = [];

  function separate(position: Vector3, radius: number, floorAt: CameraFloor,
    solids: readonly IndexedObstacle[], surfaces: readonly Octree[]): "clear" | "adjusted" | "blocked" {
    // Solve corners and the ground together. If constraints cannot be satisfied, keep the last
    // clear point instead of accepting a penetrating eye at a crowded corner.
    let adjusted = false;
    for (let pass = 0; pass < 5; pass++) {
      const floor = floorAt(position.x, position.z, position.y) + radius;
      if (position.y < floor) {
        position.y = floor;
        adjusted = true;
      }
      let depth = SKIN_M / 2;
      for (const solid of solids) {
        const { minX, minZ, maxX, maxZ } = solid.bounds;
        if (position.x < minX - radius || position.x > maxX + radius ||
          position.z < minZ - radius || position.z > maxZ + radius) continue;
        const up = solid.yMax + radius - position.y;
        const down = position.y - (solid.yMin - radius);
        if (up <= 0 || down <= 0) continue;
        const plan = circleContact(position.x, position.z, radius, solid.shape);
        if (!plan) continue;
        const vertical = position.y - down >= floor ? -down : up;
        const amount = Math.min(plan.depth, up, Math.abs(vertical));
        if (amount <= depth) continue;
        depth = amount;
        if (amount === plan.depth) push.set(plan.nx, 0, plan.nz);
        else push.set(0, amount === up ? 1 : Math.sign(vertical), 0);
      }
      sphere.center.copy(position);
      sphere.radius = radius;
      for (const tree of surfaces) {
        triangles.length = 0;
        tree.getSphereTriangles(sphere, triangles);
        for (const triangle of triangles) {
          triangle.closestPointToPoint(position, closest);
          const distance = position.distanceTo(closest);
          if (radius - distance <= depth) continue;
          depth = radius - distance;
          if (distance > 1e-8) push.copy(position).sub(closest).divideScalar(distance);
          else triangle.getNormal(push);
        }
      }
      if (depth <= SKIN_M / 2) return adjusted ? "adjusted" : "clear";
      position.addScaledVector(push, depth + SKIN_M);
      adjusted = true;
    }
    return "blocked";
  }

  return {
    /**
     * Advance from the current eye towards its requested pose in short sweeps. Resolve away
     * from near-plane contacts (allowing tangential motion), or stop for a straight camera boom.
     * Only cells around the swept segment are read, even for a long fly-to.
     */
    move(eye: Vector3, requested: Vector3, radius: number, index: ObstacleIndex,
      floorAt: CameraFloor, slide = true): void {
      offset.subVectors(requested, eye);
      const distance = offset.length();
      const chunks = Math.max(1, Math.ceil(distance / QUERY_SPAN_M));
      chunkDelta.copy(offset).divideScalar(chunks);
      for (let chunk = 0; chunk < chunks; chunk++) {
        stepGoal.copy(eye).add(chunkDelta);
        bounds.min.copy(eye).min(stepGoal);
        bounds.max.copy(eye).max(stepGoal);
        bounds.expandByScalar(2 * radius);
        // Sliding or following a slope can move the eye outside the original vertical range.
        bounds.max.y = Math.max(bounds.max.y,
          floorAt(eye.x, eye.z, eye.y) + radius, floorAt(stepGoal.x, stepGoal.z, stepGoal.y) + radius);
        const solids = index.query({
          minX: bounds.min.x, maxX: bounds.max.x, minZ: bounds.min.z, maxZ: bounds.max.z,
        }, bounds.min.y, bounds.max.y).filter((solid) => !landmarkSurfaces.has(solid.source));
        const surfaces: Octree[] = [];
        for (const tree of landmarkSurfaces.values()) {
          if (tree.bounds.intersectsBox(bounds)) surfaces.push(tree);
        }
        const stepM = solids.length || surfaces.length ? radius / 2 : 2;
        const steps = Math.max(1, Math.ceil(distance / chunks / stepM));
        stepStart.copy(eye);
        for (let step = 0; step < steps; step++) {
          stepGoal.copy(eye).addScaledVector(chunkDelta, 1 / steps);
          const result = separate(stepGoal, radius, floorAt, solids, surfaces);
          if (!slide && result !== "clear") {
            // Refine the boom length to millimetres so it does not pulse as the car moves.
            let clear = 0;
            let blocked = 1 / steps;
            for (let i = 0; i < 7; i++) {
              const t = (clear + blocked) / 2;
              stepGoal.copy(eye).addScaledVector(chunkDelta, t);
              if (separate(stepGoal, radius, floorAt, solids, surfaces) === "clear") clear = t;
              else blocked = t;
            }
            eye.addScaledVector(chunkDelta, clear);
            return;
          }
          if (result === "blocked") return;
          eye.copy(stepGoal);
        }
        if (eye.distanceToSquared(stepStart) < 1e-8) return;
      }
    },
  };
}
