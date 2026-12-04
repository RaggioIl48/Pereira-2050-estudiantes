import { describe, it, expect } from "vitest";
import { normalizeDeg, clamp, degToRad, distance2D } from "../../../src/domain/math";

describe("domain/math", () => {
  describe("normalizeDeg", () => {
    it("normalizes positive degrees within [0, 360)", () => {
      expect(normalizeDeg(0)).toBe(0);
      expect(normalizeDeg(90)).toBe(90);
      expect(normalizeDeg(359.9)).toBeCloseTo(359.9);
      expect(normalizeDeg(360)).toBe(0);
      expect(normalizeDeg(370)).toBe(10);
      expect(normalizeDeg(720)).toBe(0);
    });

    it("normalizes negative degrees into [0, 360)", () => {
      expect(normalizeDeg(-15)).toBe(345);
      expect(normalizeDeg(-360)).toBe(0);
      expect(normalizeDeg(-375)).toBe(345);
    });

    it("handles non-finite values safely", () => {
      expect(normalizeDeg(NaN)).toBe(0);
      expect(normalizeDeg(Infinity)).toBe(0);
    });
  });

  describe("clamp", () => {
    it("clamps values inside and outside bounds", () => {
      expect(clamp(5, 0, 10)).toBe(5);
      expect(clamp(-5, 0, 10)).toBe(0);
      expect(clamp(15, 0, 10)).toBe(10);
    });

    it("handles non-finite numbers safely", () => {
      expect(clamp(NaN, 1, 100)).toBe(1);
    });
  });

  describe("degToRad", () => {
    it("converts degrees to radians correctly", () => {
      expect(degToRad(0)).toBe(0);
      expect(degToRad(90)).toBeCloseTo(Math.PI / 2);
      expect(degToRad(180)).toBeCloseTo(Math.PI);
      expect(degToRad(360)).toBe(0);
    });
  });

  describe("distance2D", () => {
    it("calculates Euclidean distance on the XZ plane", () => {
      expect(distance2D({ x: 0, z: 0 }, { x: 3, z: 4 })).toBe(5);
    });
  });
});
