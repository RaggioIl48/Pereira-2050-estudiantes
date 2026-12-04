import { describe, expect, it } from "vitest";
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { buildRoadMesh, type RoadMeshArrays } from "../../../../src/domain/geometry/roadMesh";
import type { Road } from "../../../../src/domain/types";

function road(id: string, endpoints: [number, number][]): Road {
  return {
    id, label: id, type: "calle", width: 6,
    nodes: endpoints.map(([x, z], i) => ({ id: `${id}-${i}`, position: { x, z } })),
  };
}

function pavementHits(arrays: RoadMeshArrays, x: number, z: number): number[] {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(arrays.positions, 3));
  geometry.setIndex(new BufferAttribute(arrays.indices, 1));
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const ray = new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0));
  const heights = ray.intersectObject(new Mesh(geometry, material)).map(({ point }) => point.y);
  geometry.dispose();
  material.dispose();
  return heights;
}

describe("rendered pilot pavement", () => {
  const main = road("pilot", [[-15, 0], [15, 0]]);
  const branch = road("approach", [[0, -15], [0, 15]]);
  const unrelated = road("other", [[50, -15], [50, 15]]);
  const roads = [main, branch, unrelated];
  const groundAt = (x: number, z: number) => z * z * 0.018 + x * 0.01;
  const pilot = { roads: new Set([main.id]), approaches: new Set([branch.id]) };

  it("draws one pavement through an overlap and matches the pilot at its lateral contact", () => {
    const merged = buildRoadMesh(roads, new Map(), groundAt, false, undefined, undefined, pilot);
    const previous = buildRoadMesh(roads, new Map(), groundAt);
    expect(pavementHits(previous, 0.21, 1.17)).toHaveLength(2);
    expect(pavementHits(merged, 0.21, 1.17)).toHaveLength(1);
    expect(pavementHits(merged, 0.21, 2.999)[0]).toBeCloseTo(pavementHits(merged, 0.21, 3.001)[0], 2);
    expect(merged.materialGroups.some(({ kind }) => kind === "pilotPavement")).toBe(true);
  });

  it("retains the original surface outside the connected approaches", () => {
    const merged = buildRoadMesh(roads, new Map(), groundAt, false, undefined, undefined, pilot);
    const previous = buildRoadMesh(roads, new Map(), groundAt);
    expect(pavementHits(merged, 0.21, 10.29)).toEqual(pavementHits(previous, 0.21, 10.29));
    expect(pavementHits(merged, 50.21, 10.29)).toEqual(pavementHits(previous, 50.21, 10.29));
  });
});
