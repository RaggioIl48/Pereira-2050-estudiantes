import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { partitionTriangles, type SectorGroup } from "../../../src/scene/sectors/sectorGrid";
import { boxDistance, sectorLevel, type SectorLodPolicy } from "../../../src/scene/sectors/sectorLod";
import { buildSectorCells, disposeSectorCells, updateSectorLevels } from "../../../src/scene/sectors/sectorMeshes";
import { DEFAULT_SECTOR_SETTINGS, readSectorSettings } from "../../../src/scene/sectors/sectorSettings";

/** A strip of unit quads along x (two triangles each), at height y = i, from x = 0 to x = n. */
function strip(n: number): { positions: Float32Array; indices: Uint32Array } {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= n; i++) positions.push(i, i, 0, i, i, 1);
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}

const triangles = (indices: ArrayLike<number>, start = 0, count = indices.length) => {
  const out: string[] = [];
  for (let i = start; i < start + count; i += 3) out.push(`${indices[i]},${indices[i + 1]},${indices[i + 2]}`);
  return out;
};

describe("partitionTriangles", () => {
  it("puts every triangle, whole and once, in the cell of its centroid", () => {
    const { positions, indices } = strip(10);
    const parts = partitionTriangles(positions, indices, [], 4);
    expect(parts.map(({ ix, iz }) => [ix, iz])).toEqual([[0, 0], [1, 0], [2, 0]]);
    expect(parts.flatMap((part) => triangles(part.indices)).sort()).toEqual(triangles(indices).sort());
    for (const part of parts) {
      for (let i = 0; i < part.indices.length; i += 3) {
        const x = (positions[part.indices[i] * 3] + positions[part.indices[i + 1] * 3] + positions[part.indices[i + 2] * 3]) / 3;
        expect(Math.floor(x / 4)).toBe(part.ix);
      }
    }
  });

  it("bounds each cell by the vertices its triangles use", () => {
    const { positions, indices } = strip(10);
    const [first, , last] = partitionTriangles(positions, indices, [], 4);
    expect(first.box).toEqual({ min: [0, 0, 0], max: [4, 4, 1] });
    expect(last.box).toEqual({ min: [8, 8, 0], max: [10, 10, 1] });
  });

  it("keeps the material groups in order and drops the ones a cell does not use", () => {
    const { positions, indices } = strip(8);
    // Quads 0-3 are material 0, quads 4-7 material 3.
    const groups: SectorGroup[] = [{ start: 0, count: 24, materialIndex: 0 }, { start: 24, count: 24, materialIndex: 3 }];
    const parts = partitionTriangles(positions, indices, groups, 6);
    expect(parts[0].groups).toEqual([{ start: 0, count: 24, materialIndex: 0 }, { start: 24, count: 12, materialIndex: 3 }]);
    expect(parts[1].groups).toEqual([{ start: 0, count: 12, materialIndex: 3 }]);
    // Within a group the input order is kept.
    expect(triangles(parts[0].indices, 0, 24)).toEqual(triangles(indices, 0, 24));
  });

  it("leaves its inputs untouched", () => {
    const { positions, indices } = strip(6);
    const before = [Array.from(positions), Array.from(indices)];
    partitionTriangles(positions, indices, [], 2);
    expect([Array.from(positions), Array.from(indices)]).toEqual(before);
  });

  it("handles negative coordinates and rejects a non-positive cell", () => {
    const { positions, indices } = strip(4);
    for (let i = 0; i < positions.length; i += 3) positions[i] -= 10;
    // x from -10 to -6: the first quad (centroids -9.67, -9.33) is in cell -4 (-12 … -9), the rest in -3.
    expect(partitionTriangles(positions, indices, [], 3).map(({ ix }) => ix)).toEqual([-4, -3]);
    expect(() => partitionTriangles(positions, indices, [], 0)).toThrow();
  });
});

describe("sector levels", () => {
  const box = { min: [0, 0, 0] as [number, number, number], max: [10, 5, 10] as [number, number, number] };
  const policy: SectorLodPolicy = { farFrom: 100, hideBeyond: 1000, hysteresis: 0.05 };

  it("measures the distance to the nearest point of the box", () => {
    expect(boxDistance(box, 5, 2, 5)).toBe(0);
    expect(boxDistance(box, 13, 9, 10)).toBe(5);
  });

  it("goes near → far → hidden with the distance", () => {
    expect(sectorLevel(50, 50, policy)).toBe("near");
    expect(sectorLevel(200, 200, policy)).toBe("far");
    expect(sectorLevel(2000, 2000, policy)).toBe("hidden");
  });

  it("keeps the previous level inside the margin of a threshold", () => {
    expect(sectorLevel(103, 103, policy, "near")).toBe("near");
    expect(sectorLevel(103, 103, policy, "far")).toBe("far");
    expect(sectorLevel(97, 97, policy, "far")).toBe("far");
    expect(sectorLevel(94, 94, policy, "far")).toBe("near");
    expect(sectorLevel(1020, 1020, policy, "far")).toBe("far");
    expect(sectorLevel(1020, 1020, policy, "hidden")).toBe("hidden");
    expect(sectorLevel(940, 940, policy, "hidden")).toBe("far");
  });

  it("never hides or simplifies without the thresholds (no fog, no far level)", () => {
    expect(sectorLevel(1e6, 1e6, { farFrom: null, hideBeyond: null, hysteresis: 0.05 })).toBe("near");
  });
});

describe("sector meshes", () => {
  function source() {
    const { positions, indices } = strip(8);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.addGroup(0, 24, 0);
    geometry.addGroup(24, 24, 3);
    return geometry;
  }
  const materials = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()];

  it("shares the source's vertex attributes and bounds each cell by its own triangles", () => {
    const geometry = source();
    const cells = buildSectorCells(geometry, materials, { name: "roads", cellSize: 6, farDrop: new Set([3]), receiveShadow: true });
    expect(cells).toHaveLength(2);
    for (const cell of cells) {
      expect(cell.mesh.geometry.getAttribute("position")).toBe(geometry.getAttribute("position"));
      expect(cell.mesh.receiveShadow).toBe(true);
      expect(cell.mesh.matrixAutoUpdate).toBe(false);
    }
    expect(cells[1].mesh.geometry.boundingBox!.min.x).toBe(6);
    expect(cells[0].mesh.name).toBe("roads-cell-0_0");
    // Not pickable: nothing is added to an intersection list.
    const hits: THREE.Intersection[] = [];
    cells[0].mesh.raycast(new THREE.Raycaster(), hits);
    expect(hits).toHaveLength(0);
  });

  it("hides far cells and drops their fine-detail groups, changing only render state", () => {
    const geometry = source();
    const cells = buildSectorCells(geometry, materials, { name: "roads", cellSize: 6, farDrop: new Set([3]) });
    const policy: SectorLodPolicy = { farFrom: 20, hideBeyond: 100, hysteresis: 0.05 };
    const positions = Array.from(geometry.getAttribute("position").array);
    // The viewer near cell 0 (x 0..6): cell 0 near, cell 1 (x 6..8) near as well.
    expect(updateSectorLevels(cells, 3, 0, 0, policy, new THREE.Vector3(1, 0, 0))).toEqual({ near: 2, far: 0, hidden: 0 });
    // From x = -60: cell 0 is 60 m away (far, without material 3), cell 1 is 66 m away (far).
    expect(updateSectorLevels(cells, -60, 0, 0, policy, new THREE.Vector3(1, 0, 0))).toEqual({ near: 0, far: 2, hidden: 0 });
    expect(cells[0].mesh.geometry.groups.map(({ materialIndex }) => materialIndex)).toEqual([0]);
    expect(cells[1].mesh.geometry.groups).toEqual([]);
    // From x = -200 both are beyond the fog.
    expect(updateSectorLevels(cells, -200, 0, 0, policy, new THREE.Vector3(1, 0, 0))).toEqual({ near: 0, far: 0, hidden: 2 });
    expect(cells.every(({ mesh }) => !mesh.visible)).toBe(true);
    // Back: whole again, the same data.
    updateSectorLevels(cells, 3, 0, 0, policy, new THREE.Vector3(1, 0, 0));
    expect(cells.every(({ mesh }) => mesh.visible)).toBe(true);
    expect(cells[0].mesh.geometry.groups.map(({ materialIndex }) => materialIndex)).toEqual([0, 3]);
    expect(Array.from(geometry.getAttribute("position").array)).toEqual(positions);
  });

  it("keeps every group with a single material (groups are not drawn separately)", () => {
    const cells = buildSectorCells(source(), materials[0], { name: "roads", cellSize: 100, farDrop: new Set([3]) });
    expect(cells[0].farGroups).toEqual(cells[0].nearGroups);
  });

  it("uses camera depth for fog and restores the road before it becomes visible through fog", () => {
    const cells = buildSectorCells(source(), materials, { name: "roads", cellSize: 100 });
    const policy: SectorLodPolicy = { farFrom: null, hideBeyond: 100, hysteresis: 0.05 };
    expect(updateSectorLevels(cells, -200, 0, 0, policy, new THREE.Vector3(0, 0, 1)).near).toBe(1);
    expect(updateSectorLevels(cells, -200, 0, 0, policy, new THREE.Vector3(1, 0, 0)).hidden).toBe(1);
    expect(updateSectorLevels(cells, -100, 0, 0, policy, new THREE.Vector3(1, 0, 0)).near).toBe(1);
  });

  it("frees only the cells' own buffers", () => {
    const geometry = source();
    const cells = buildSectorCells(geometry, materials, { name: "roads", cellSize: 6 });
    const cellGeometry = cells[0].mesh.geometry;
    let attributesAtDisposal: string[] | undefined;
    cellGeometry.addEventListener("dispose", () => { attributesAtDisposal = Object.keys(cellGeometry.attributes); });
    disposeSectorCells(cells);
    expect(attributesAtDisposal).toEqual([]);
    expect(cellGeometry.getAttribute("position")).toBe(geometry.getAttribute("position"));
  });
});

describe("readSectorSettings", () => {
  it("defaults to sectors with the fog cut-off and the far level", () => {
    expect(readSectorSettings("")).toEqual(DEFAULT_SECTOR_SETTINGS);
  });

  it("reads the switches and a valid cell size", () => {
    expect(readSectorSettings("?sectors=0").enabled).toBe(false);
    expect(readSectorSettings("?sectorHide=0&sectorFar=0")).toMatchObject({ hideBeyondFog: false, farLevel: false });
    expect(readSectorSettings("?sectorSize=250").cellSize).toBe(250);
    expect(readSectorSettings("?sectorSize=5").cellSize).toBe(DEFAULT_SECTOR_SETTINGS.cellSize);
  });
});
