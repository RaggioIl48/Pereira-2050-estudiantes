import * as THREE from "three";
import { partitionTriangles, type SectorBox, type SectorGroup } from "./sectorGrid";
import { boxDistance, sectorLevel, type SectorLevel, type SectorLodPolicy } from "./sectorLod";

/** One drawable sector: its mesh, its bounds and the material groups of each level. */
export interface SectorCell {
  ix: number;
  iz: number;
  mesh: THREE.Mesh;
  box: SectorBox;
  nearGroups: SectorGroup[];
  farGroups: SectorGroup[];
  level: SectorLevel;
}

export interface SectorMeshOptions {
  name: string;
  cellSize: number;
  /** Material indices left out at the `far` level (fine detail). */
  farDrop?: ReadonlySet<number>;
  receiveShadow?: boolean;
  castShadow?: boolean;
}

/**
 * Splits a territory-wide geometry into one mesh per sector. The cell geometries share the source's
 * vertex attributes (one GPU copy) and own only their index and bounds, which is what lets the
 * renderer frustum-cull each sector. The meshes do not raycast: the source meshes this is used for
 * are not pickable either.
 */
export function buildSectorCells(
  source: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  options: SectorMeshOptions,
): SectorCell[] {
  const index = source.getIndex();
  const position = source.getAttribute("position");
  if (!index || !position) return [];
  const groups = source.groups.map(({ start, count, materialIndex }) => ({ start, count, materialIndex: materialIndex ?? 0 }));
  const parts = partitionTriangles(position.array, index.array, groups, options.cellSize);
  const farDrop = Array.isArray(material) ? options.farDrop : undefined;
  return parts.map((part) => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(new THREE.BufferAttribute(part.indices, 1));
    for (const group of part.groups) geometry.addGroup(group.start, group.count, group.materialIndex);
    // computeBoundingBox/Sphere would read every shared vertex, not just this cell's.
    geometry.boundingBox = new THREE.Box3(new THREE.Vector3(...part.box.min), new THREE.Vector3(...part.box.max));
    geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${options.name}-cell-${part.ix}_${part.iz}`;
    mesh.raycast = () => {};
    mesh.receiveShadow = options.receiveShadow ?? false;
    mesh.castShadow = options.castShadow ?? false;
    // World-space geometry that never moves: no per-frame matrix update.
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    const farGroups = farDrop ? part.groups.filter((group) => !farDrop.has(group.materialIndex)) : part.groups;
    return { ix: part.ix, iz: part.iz, mesh, box: part.box, nearGroups: part.groups, farGroups, level: "near" as SectorLevel };
  });
}

/**
 * Sets each cell's level for a viewer at (x, y, z): hidden cells are not drawn, far cells draw only
 * their `farGroups`. Only render state changes (`visible`, `geometry.groups`). Returns the count per level.
 */
export function updateSectorLevels(
  cells: readonly SectorCell[],
  x: number,
  y: number,
  z: number,
  policy: SectorLodPolicy,
  forward: THREE.Vector3,
): Record<SectorLevel, number> {
  const counts: Record<SectorLevel, number> = { near: 0, far: 0, hidden: 0 };
  const { x: dx, y: dy, z: dz } = forward;
  for (const cell of cells) {
    const { min, max } = cell.box;
    // Three.js fog is evaluated along the view axis. Project the nearest corner of the box.
    const fogDepth = ((dx >= 0 ? min[0] : max[0]) - x) * dx
      + ((dy >= 0 ? min[1] : max[1]) - y) * dy
      + ((dz >= 0 ? min[2] : max[2]) - z) * dz;
    const level = sectorLevel(boxDistance(cell.box, x, y, z), fogDepth, policy, cell.level);
    counts[level]++;
    if (level === cell.level) continue;
    cell.level = level;
    cell.mesh.visible = level !== "hidden";
    // Material groups drive the draw calls of an array material; the far set is a subset of the near one.
    cell.mesh.geometry.groups = level === "far" ? cell.farGroups : cell.nearGroups;
  }
  return counts;
}

/** Releases the cells' own index buffers. The shared vertex attributes belong to the source geometry. */
export function disposeSectorCells(cells: readonly SectorCell[]): void {
  for (const { mesh } of cells) {
    const geometry = mesh.geometry;
    // Detach the shared attributes first: disposing a geometry also frees its attributes' GPU buffers.
    const attributes = Object.entries(geometry.attributes);
    for (const [name] of attributes) geometry.deleteAttribute(name);
    geometry.dispose();
    // React can run effect cleanup and setup again with the same geometry.
    for (const [name, attribute] of attributes) geometry.setAttribute(name, attribute);
  }
}
