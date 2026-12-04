import { describe, expect, it } from "vitest";
import { perfProbeEnabled } from "../../../src/scene/rendering/PerfProbe";

describe("perfProbeEnabled", () => {
  it("is on only with ?perf=1, so ordinary visits never expose the scene", () => {
    expect(perfProbeEnabled("?perf=1")).toBe(true);
    expect(perfProbeEnabled("?quality=low&perf=1")).toBe(true);
    expect(perfProbeEnabled("")).toBe(false);
    expect(perfProbeEnabled("?perf=0")).toBe(false);
    expect(perfProbeEnabled("?perf=true")).toBe(false);
  });
});
