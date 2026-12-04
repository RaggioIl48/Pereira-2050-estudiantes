import { describe, expect, it } from "vitest";
import { CAR, DRIVER_SEAT_M, driveCameraPose, drivingStartNear, stepCar, type CarState, type DriveWorld } from "../../../src/domain/driving";
import { box, collisionWorld } from "../../helpers/collisionWorlds";

const flat: DriveWorld = collisionWorld({ groundAt: () => 5 });
const parked: CarState = { x: 0, z: 0, y: 5, heading: 0, speed: 0 };
const drive = (car: CarState, input: { throttle?: number; steer?: number; brake?: boolean }, seconds: number, world = flat) => {
  let state = car;
  for (let t = 0; t < seconds; t += 0.05) state = stepCar(state, { throttle: input.throttle ?? 0, steer: input.steer ?? 0, brake: input.brake ?? false }, 0.05, world);
  return state;
};

describe("free driving (4D)", () => {
  it("accelerates forward along its heading up to the top speed", () => {
    const car = drive(parked, { throttle: 1 }, 3);
    expect(car.speed).toBeCloseTo(CAR.acceleration * 3, 0);
    expect(car.z).toBeGreaterThan(15);
    expect(Math.abs(car.x)).toBeLessThan(1e-9);
    expect(drive(parked, { throttle: 1 }, 20).speed).toBe(CAR.maxSpeed);
  });

  it("brakes, coasts down, and reverses slowly", () => {
    const moving = drive(parked, { throttle: 1 }, 3);
    expect(drive(moving, { brake: true }, 2).speed).toBe(0);
    expect(drive(moving, {}, 1).speed).toBeLessThan(moving.speed);
    expect(drive(parked, { throttle: -1 }, 10).speed).toBe(-CAR.maxReverse);
  });

  it("turns left with positive steer while moving, not while parked", () => {
    expect(drive(parked, { steer: 1 }, 2).heading).toBe(0);
    const turning = drive({ ...parked, speed: 10 }, { throttle: 0.2, steer: 1 }, 1);
    expect(turning.heading).toBeGreaterThan(0.5);
    expect(turning.x).toBeGreaterThan(0);
  });

  it("stops at a wall and follows the street surface height", () => {
    // A building whose south wall is the line z = 10, on ground rising 10 % to the south.
    const wall: DriveWorld = collisionWorld({ groundAt: (_x, z) => 5 + z * 0.1, buildings: [box("b", 0, 25, 40, 30)] });
    const car = drive(parked, { throttle: 1 }, 5, wall);
    // The bumper rests against the wall: neither through it nor stopped short.
    expect(car.z).toBeLessThan(10 - CAR.noseM + 0.01);
    expect(car.z).toBeGreaterThan(10 - CAR.noseM - 0.3);
    expect(car.speed).toBe(0);
    expect(car.y).toBeCloseTo(5 + car.z * 0.1, 6);
  });

  it("places the chase camera behind, the cabin camera inside and the aerial camera above", () => {
    const car: CarState = { x: 10, z: 20, y: 3, heading: Math.PI / 2, speed: 5 };
    const chase = driveCameraPose(car, "chase");
    expect(chase.position[0]).toBeLessThan(car.x);
    expect(chase.target[0]).toBeGreaterThan(car.x);
    const cabin = driveCameraPose(car, "cabin");
    expect(Math.hypot(cabin.position[0] - car.x, cabin.position[2] - car.z)).toBeLessThan(0.5);
    // Heading +X (east): the driver's side, local +X, is north (−Z).
    expect(cabin.position[2]).toBeCloseTo(car.z - DRIVER_SEAT_M, 6);
    expect(driveCameraPose(car, "aerial").position[1]).toBeGreaterThan(30);
  });

  it("starts on the nearest drivable street, heading along it", () => {
    const roads = [
      { id: "foot", type: "peatonal" as const, width: 4, nodes: [{ id: "f0", position: { x: 0, z: 5 } }, { id: "f1", position: { x: 100, z: 5 } }] },
      { id: "r", type: "calle" as const, width: 8, nodes: [{ id: "a", position: { x: 0, z: 30 } }, { id: "b", position: { x: 100, z: 30 } }] },
    ];
    expect(drivingStartNear(roads, { x: 40, z: 0 })).toEqual({ x: 40, z: 30, heading: Math.PI / 2 });
  });
});
