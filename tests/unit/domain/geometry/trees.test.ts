import { describe, it, expect } from "vitest";
import { scatterTrees } from "../../../../src/domain/geometry/trees";
import { Area, Building, Road } from "../../../../src/domain/types";

describe("scatterTrees (G1-T15 Contract)", () => {
  const parkArea: Area = {
    id: "park-1",
    type: "parque",
    polygon: [
      { x: 0, z: 0 },
      { x: 60, z: 0 },
      { x: 60, z: 50 },
      { x: 0, z: 50 },
    ], // 60 * 50 = 3000 m² -> max 3000 / 150 = 20 trees
  };

  const greenArea: Area = {
    id: "green-1",
    type: "verde",
    polygon: [
      { x: 100, z: 0 },
      { x: 130, z: 0 },
      { x: 130, z: 20 },
      { x: 100, z: 20 },
    ], // 30 * 20 = 600 m² -> max 600 / 150 = 4 trees
  };

  const plazaArea: Area = {
    id: "plaza-1",
    type: "plaza",
    polygon: [
      { x: 200, z: 0 },
      { x: 250, z: 0 },
      { x: 250, z: 50 },
      { x: 200, z: 50 },
    ],
  };

  const building: Building = {
    id: "bld-1",
    type: "comercial",
    position: { x: 30, z: 25 },
    rotationDeg: 0,
    width: 20,
    depth: 20,
    height: 10,
  }; // Occupies x: [20, 40], z: [15, 35] in park-1

  const road: Road = {
    id: "road-1",
    type: "calle",
    width: 8,
    nodes: [
      { id: "n1", position: { x: 0, z: 10 } },
      { id: "n2", position: { x: 60, z: 10 } },
    ],
  }; // Passes through park-1 at z = 10, width 8 -> clearance 8/2 + 1 = 5m (z in [5, 15])

  it("sin áreas devuelve una lista vacía", () => {
    const trees = scatterTrees([], [], [], 42);
    expect(trees).toEqual([]);
  });

  it("ignora áreas que no son parque ni verde (ej. plaza)", () => {
    const trees = scatterTrees([plazaArea], [], [], 42);
    expect(trees).toEqual([]);
  });

  it("misma semilla produce el mismo resultado y semillas distintas varían", () => {
    const trees1 = scatterTrees([parkArea], [], [], 12345);
    const trees2 = scatterTrees([parkArea], [], [], 12345);
    const trees3 = scatterTrees([parkArea], [], [], 99999);

    expect(trees1).toEqual(trees2);
    expect(trees1.length).toBeGreaterThan(0);
    expect(trees1).not.toEqual(trees3);
  });

  it("respeta el límite de 1 árbol por cada 150 m² como máximo", () => {
    const trees = scatterTrees([parkArea, greenArea], [], [], 42);
    const parkTrees = trees.filter((t) => t.x >= 0 && t.x <= 60 && t.z >= 0 && t.z <= 50);
    const greenTrees = trees.filter((t) => t.x >= 100 && t.x <= 130 && t.z >= 0 && t.z <= 20);

    // 3000 m² / 150 = 20 trees max
    expect(parkTrees.length).toBeLessThanOrEqual(20);
    // 600 m² / 150 = 4 trees max
    expect(greenTrees.length).toBeLessThanOrEqual(4);
  });

  it("respeta el límite global de 6000 árboles como máximo", () => {
    // Large area of 1,500,000 m²
    const hugeArea: Area = {
      id: "huge-park",
      type: "parque",
      polygon: [
        { x: 0, z: 0 },
        { x: 1500, z: 0 },
        { x: 1500, z: 1000 },
        { x: 0, z: 1000 },
      ],
    };
    const trees = scatterTrees([hugeArea], [], [], 42);
    expect(trees.length).toBeLessThanOrEqual(6000);
  });

  it("ningún árbol queda dentro de la huella de un edificio", () => {
    const trees = scatterTrees([parkArea], [building], [], 42);
    // Building bounds: [20, 40] in x, [15, 35] in z
    for (const tree of trees) {
      const insideBuilding = tree.x >= 20 && tree.x <= 40 && tree.z >= 15 && tree.z <= 35;
      expect(insideBuilding).toBe(false);
    }
  });

  it("descarta puntos a menos de la mitad de la anchura de una carretera más 1 m", () => {
    const trees = scatterTrees([parkArea], [], [road], 42);
    // Road at z=10 with width=8: clearance is 8/2 + 1 = 5m -> distance from z=10 must be > 5
    for (const tree of trees) {
      if (tree.x >= 0 && tree.x <= 60) {
        const distToRoad = Math.abs(tree.z - 10);
        expect(distToRoad).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it("un edificio nuevo en una zona no recoloca los árboles de otra zona", () => {
    const before = scatterTrees([parkArea, greenArea], [], [], 42);
    const after = scatterTrees([parkArea, greenArea], [building], [], 42);
    const inGreen = (t: { x: number }) => t.x >= 100;
    expect(before.filter(inGreen).length).toBeGreaterThan(0);
    expect(after.filter(inGreen)).toEqual(before.filter(inGreen));
  });

  it("funciona con el dataset real de Pereira en menos de 1500ms y respeta límites", async () => {
    const fs = await import("fs");
    const world = JSON.parse(fs.readFileSync("public/data/pereira-centro/world.json", "utf8"));
    const start = performance.now();
    const trees = scatterTrees(world.areas, world.buildings, world.roads, 42);
    const duration = performance.now() - start;
    console.log("Real world tree count:", trees.length, "computed in ms:", duration.toFixed(1));
    expect(duration).toBeLessThan(1500);
    expect(trees.length).toBeGreaterThan(50);
    expect(trees.length).toBeLessThanOrEqual(6000);
  });
});
