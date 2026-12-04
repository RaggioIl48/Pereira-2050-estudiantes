import { describe, expect, it } from "vitest";
import { selectWorld } from "../../../src/persistence/worldSelection";
import { osmCacheKey, DATASETS, ORIGIN } from "../../../scripts/osm/datasets";

describe("one complete Pereira city", () => {
  it("uses the same complete city and existing expanded save for every entry URL", () => {
    for (const search of ["", "?demo", "?map=unknown", "?map=center", "?map=expanded"]) {
      expect(selectWorld(search)).toEqual({ path: "data/pereira-ampliada/", database: "pereira3d-expanded" });
    }
  });
  it("loads and stores the expanded map independently", () => {
    expect(selectWorld("?map=expanded")).toEqual({ path: "data/pereira-ampliada/", database: "pereira3d-expanded" });
  });
  it("does not reuse a cache for a different extent or query", () => {
    expect(osmCacheKey("roads", "old bbox")).not.toBe(osmCacheKey("roads", "expanded bbox"));
    expect(osmCacheKey("roads", "expanded bbox")).toBe(osmCacheKey("roads", "expanded bbox"));
    expect(osmCacheKey("roads", "query")).not.toBe(osmCacheKey("buildings", "query"));
  });
  it("keeps the plaza origin and contains the requested south-west extension", () => {
    expect(ORIGIN).toEqual({ lat: 4.8143212, lon: -75.694638 });
    expect(DATASETS.expanded.bbox.west).toBeLessThan(-75.73897);
    expect(DATASETS.expanded.bbox.south).toBeLessThan(4.794);
    expect(DATASETS.expanded.bbox.north).toBeGreaterThanOrEqual(DATASETS.center.bbox.north);
    expect(DATASETS.expanded.bbox.east).toBeGreaterThanOrEqual(DATASETS.center.bbox.east);
  });
});
