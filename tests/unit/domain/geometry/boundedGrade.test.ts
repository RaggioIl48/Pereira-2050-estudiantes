import { expect, it } from "vitest";
import { boundGrade } from "../../../../src/domain/geometry/boundedGrade";

it("limits rises and drops on uneven samples while holding each junction", () => {
  const stations = Float64Array.of(0, 2, 5, 9, 10, 16);
  const heights = Float64Array.of(0, 5, -3, 2, 0, 0);
  boundGrade(stations, heights, [{ station: 0, y: 0 }, { station: 9, y: 0.5 }, { station: 16, y: 0.1 }], 0.12);

  expect(heights[0]).toBeCloseTo(0);
  expect(heights[3]).toBeCloseTo(0.5);
  expect(heights[5]).toBeCloseTo(0.1);
  for (let i = 1; i < heights.length; i++) {
    expect(Math.abs(heights[i] - heights[i - 1]) / (stations[i] - stations[i - 1])).toBeLessThan(0.12001);
  }
});

it("keeps fixed connections when an edit leaves too little distance for the target grade", () => {
  const stations = Float64Array.of(0, 2, 5);
  const heights = Float64Array.of(2, 9, 1);
  boundGrade(stations, heights, [{ station: 0, y: 2 }, { station: 5, y: 3 }], 0.12);

  expect(heights[0]).toBeCloseTo(2);
  expect(heights[1]).toBeCloseTo(2.4);
  expect(heights[2]).toBeCloseTo(3);
});
