import { describe, it, expect } from "vitest";
import { footprintsOverlap } from "../../../../src/domain/geometry/overlap";
import { Vec2 } from "../../../../src/domain/types";

describe("footprintsOverlap (G1-T16 Contract)", () => {
  it("dos cuadrados separados no se solapan", () => {
    const squareA: Vec2[] = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 10 },
    ];
    const squareB: Vec2[] = [
      { x: 20, z: 20 },
      { x: 30, z: 20 },
      { x: 30, z: 30 },
      { x: 20, z: 30 },
    ];
    expect(footprintsOverlap(squareA, squareB)).toBe(false);
    expect(footprintsOverlap(squareB, squareA)).toBe(false);
  });

  it("dos cuadrados que se tocan solo en un borde no se solapan", () => {
    const squareA: Vec2[] = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 10 },
    ];
    // Shares the edge from (10, 0) to (10, 10)
    const squareB: Vec2[] = [
      { x: 10, z: 0 },
      { x: 20, z: 0 },
      { x: 20, z: 10 },
      { x: 10, z: 10 },
    ];
    expect(footprintsOverlap(squareA, squareB)).toBe(false);
    expect(footprintsOverlap(squareB, squareA)).toBe(false);
  });

  it("dos cuadrados que se cruzan se solapan", () => {
    const squareA: Vec2[] = [
      { x: 0, z: 0 },
      { x: 20, z: 0 },
      { x: 20, z: 20 },
      { x: 0, z: 20 },
    ];
    const squareB: Vec2[] = [
      { x: 10, z: 10 },
      { x: 30, z: 10 },
      { x: 30, z: 30 },
      { x: 10, z: 30 },
    ];
    expect(footprintsOverlap(squareA, squareB)).toBe(true);
    expect(footprintsOverlap(squareB, squareA)).toBe(true);
  });

  it("un cuadrado dentro de otro se solapan", () => {
    const outer: Vec2[] = [
      { x: 0, z: 0 },
      { x: 40, z: 0 },
      { x: 40, z: 40 },
      { x: 0, z: 40 },
    ];
    const inner: Vec2[] = [
      { x: 10, z: 10 },
      { x: 20, z: 10 },
      { x: 20, z: 20 },
      { x: 10, z: 20 },
    ];
    expect(footprintsOverlap(outer, inner)).toBe(true);
    expect(footprintsOverlap(inner, outer)).toBe(true);
  });

  it("una L cóncava que rodea un cuadrado sin tocarlo no se solapan", () => {
    // L-shaped polygon:
    // (0,0) -> (30,0) -> (30,10) -> (10,10) -> (10,30) -> (0,30)
    const concaveL: Vec2[] = [
      { x: 0, z: 0 },
      { x: 30, z: 0 },
      { x: 30, z: 10 },
      { x: 10, z: 10 },
      { x: 10, z: 30 },
      { x: 0, z: 30 },
    ];
    // Square located in the notch: x from 15 to 25, z from 15 to 25
    const squareInNotch: Vec2[] = [
      { x: 15, z: 15 },
      { x: 25, z: 15 },
      { x: 25, z: 25 },
      { x: 15, z: 25 },
    ];
    expect(footprintsOverlap(concaveL, squareInNotch)).toBe(false);
    expect(footprintsOverlap(squareInNotch, concaveL)).toBe(false);
  });
});
