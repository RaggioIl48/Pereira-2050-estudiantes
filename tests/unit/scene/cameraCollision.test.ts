import { describe, expect, it } from "vitest";
import { BoxGeometry, Mesh, Vector3 } from "three";
import { createObstacleIndex } from "../../../src/domain/collision/obstacles";
import { cameraClearance, createCameraSweep, registerCameraLandmark } from "../../../src/scene/interaction/cameraCollision";

const floor = () => 0;
const radius = 0.35;
const indexWithWall = () => {
  const index = createObstacleIndex();
  const source = "building:test";
  index.replaceSource(source, [{
    id: "wall",
    source,
    kind: "building",
    yMin: 0,
    yMax: 8,
    shape: { kind: "wall", halfThickness: 0.03, points: [{ x: 0, z: -5 }, { x: 0, z: 5 }] },
  }]);
  return index;
};

describe("camera clearance", () => {
  it("keeps the corners of the near plane inside the tested radius", () => {
    const near = 0.25;
    const fov = 45;
    const aspect = 32 / 9;
    const halfHeight = near * Math.tan(Math.PI / 8);
    expect(cameraClearance(near, fov, aspect)).toBeGreaterThan(Math.hypot(near, halfHeight, halfHeight * aspect));
  });

  it("stops a large zoom step at a thin wall and slides along it to the corner", () => {
    const index = indexWithWall();
    const sweep = createCameraSweep();
    const eye = new Vector3(-12, 2, 0);
    sweep.move(eye, new Vector3(8, 2, 0), radius, index, floor);
    expect(eye.x).toBeCloseTo(-0.38, 2);
    sweep.move(eye, new Vector3(1, 2, 4), radius, index, floor);
    expect(eye.x).toBeLessThan(-0.379);
    expect(eye.z).toBeCloseTo(4, 2);
    sweep.move(eye, new Vector3(-0.5, 2, 6), radius, index, floor);
    sweep.move(eye, new Vector3(1, 2, 6), radius, index, floor);
    expect(eye.toArray()).toEqual([1, 2, 6]);
  });

  it("keeps the eye above a slope and allows flight over a wall at a safe height", () => {
    const index = indexWithWall();
    const sweep = createCameraSweep();
    const eye = new Vector3(-2, 3, 0);
    sweep.move(eye, new Vector3(-2, -8, 1), radius, index, (_, z) => z * 2);
    expect(eye.y).toBeCloseTo(2 + radius, 8);
    eye.set(-2, 9, 0);
    sweep.move(eye, new Vector3(2, 9, 0), radius, index, floor);
    expect(eye.toArray()).toEqual([2, 9, 0]);
  });

  it("shortens a following camera boom to stable clearance when a wall comes between it and the car", () => {
    const index = indexWithWall();
    const sweep = createCameraSweep();
    const eye = new Vector3(-2, 2, 0);
    sweep.move(eye, new Vector3(9, 2, 0), radius, index, floor, false);
    expect(eye.x).toBeCloseTo(-0.38, 2);
    const other = new Vector3(-2, 2, 0);
    sweep.move(other, new Vector3(9.5, 2, 0), radius, index, floor, false);
    expect(other.distanceTo(eye)).toBeLessThan(0.002);
  });

  it("stops at actual landmark triangles above the editable height and allows air beside them", () => {
    const index = indexWithWall();
    const exterior = new Mesh(new BoxGeometry(1, 4, 2));
    exterior.position.set(0, 10, 0);
    const unregister = registerCameraLandmark("test", exterior);
    try {
      const sweep = createCameraSweep();
      const eye = new Vector3(-4, 10, 0);
      sweep.move(eye, new Vector3(4, 10, 0), radius, index, floor);
      expect(eye.x).toBeCloseTo(-0.5 - radius, 2);
      eye.set(-4, 10, 2);
      sweep.move(eye, new Vector3(4, 10, 2), radius, index, floor);
      expect(eye.x).toBeCloseTo(4, 8);
    } finally {
      unregister();
      exterior.geometry.dispose();
    }
  });
});
