import { describe, it, expect } from "vitest";
import {
  exceedsDragThreshold,
  DEFAULT_DRAG_THRESHOLD_PX,
} from "../../../src/scene/interaction/dragThreshold";

describe("dragThreshold — exceedsDragThreshold", () => {
  it("constante por defecto es 4 px", () => {
    expect(DEFAULT_DRAG_THRESHOLD_PX).toBe(4);
  });

  it("0 px no supera el umbral", () => {
    const start = { x: 100, y: 100 };
    const current = { x: 100, y: 100 };
    expect(exceedsDragThreshold(start, current)).toBe(false);
  });

  it("3 px no supera el umbral de 4 px", () => {
    const start = { x: 100, y: 100 };
    const current = { x: 103, y: 100 };
    expect(exceedsDragThreshold(start, current)).toBe(false);
  });

  it("4 px exactos es el límite documentado y no lo supera (> 4)", () => {
    const start = { x: 100, y: 100 };
    const current = { x: 104, y: 100 };
    expect(exceedsDragThreshold(start, current)).toBe(false);
  });

  it("10 px supera el umbral de 4 px", () => {
    const start = { x: 100, y: 100 };
    const current = { x: 110, y: 100 };
    expect(exceedsDragThreshold(start, current)).toBe(true);
  });

  it("movimiento en diagonal: dx=3, dy=4 (distancia 5) supera 4 px", () => {
    const start = { x: 10, y: 10 };
    const current = { x: 13, y: 14 };
    expect(exceedsDragThreshold(start, current)).toBe(true);
  });

  it("movimiento en diagonal corto: dx=2, dy=2 (distancia ~2.83) no supera 4 px", () => {
    const start = { x: 10, y: 10 };
    const current = { x: 12, y: 12 };
    expect(exceedsDragThreshold(start, current)).toBe(false);
  });

  it("umbral personalizado", () => {
    const start = { x: 0, y: 0 };
    const current = { x: 5, y: 0 };
    expect(exceedsDragThreshold(start, current, 6)).toBe(false);
    expect(exceedsDragThreshold(start, current, 4)).toBe(true);
    expect(exceedsDragThreshold(start, current, 5)).toBe(false);
  });
});
