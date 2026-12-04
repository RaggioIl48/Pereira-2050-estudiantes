import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { scatterTrees } from "../domain/geometry/trees";
import { Vec2 } from "../domain/types";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { isAirportAirside } from "../domain/world/airport";
import { isLaRebecaManagedPark } from "../domain/world/laRebecaSector";
import { isParqueArboledaManagedZone } from "../domain/world/parqueArboledaSector";
import { isParqueLibertadManagedPark } from "../domain/world/parqueLibertadSector";
import { isInsideParqueElLago } from "../domain/world/parqueElLago";
import { isPinaresManagedPark } from "../domain/world/pinaresAlamosSector";
import { isUtpPavedPlaza } from "../domain/world/utpAccessSector";

const TREE_CELL_METRES = 480;
const skipTreeRaycast: THREE.InstancedMesh["raycast"] = () => undefined;

export const TreesLayer: React.FC = () => {
  const areas = useProjectStore((s) => s.project.areas);
  const buildings = useProjectStore((s) => s.project.buildings);
  const roads = useProjectStore((s) => s.project.roads);
  const groundAt = useWorldStore((s) => s.groundAt);
  const isDragging = useEditorStore((s) => s.isDragging);
  const isCompleteCity = useProjectStore((s) => s.project.metadata.datasetId === "pereira-ampliada");

  // Scattering over the whole city takes tens of milliseconds, so a drag keeps the last
  // layout and the trees are placed again once the object is released.
  const lastTrees = useRef<Vec2[]>([]);
  const trees = useMemo(() => {
    if (!isDragging) {
      const scattered = scatterTrees(areas, buildings, roads, 42);
      lastTrees.current = isCompleteCity
        ? scattered.filter(
            (p) =>
              !isAirportAirside(p) &&
              !isLaRebecaManagedPark(p, areas) &&
              !isParqueArboledaManagedZone(p) &&
              !isParqueLibertadManagedPark(p, areas) &&
              !isInsideParqueElLago(p) &&
              !isPinaresManagedPark(p, areas) &&
              !isUtpPavedPlaza(p)
          )
        : scattered;
    }
    return lastTrees.current;
  }, [areas, buildings, roads, isDragging, isCompleteCity]);

  const shared = useMemo(() => ({
    trunk: new THREE.CylinderGeometry(0.25, 0.4, 2.2, 4),
    foliage: new THREE.ConeGeometry(1.6, 3.2, 5),
    bark: new THREE.MeshLambertMaterial({ color: "#5c4033" }),
    leaves: new THREE.MeshLambertMaterial({ color: "#2d6a4f" }),
  }), []);
  const meshes = useMemo(() => {
    const cells = new Map<string, Vec2[]>();
    for (const tree of trees) {
      const id = `${Math.floor(tree.x / TREE_CELL_METRES)}_${Math.floor(tree.z / TREE_CELL_METRES)}`;
      const cell = cells.get(id);
      if (cell) cell.push(tree);
      else cells.set(id, [tree]);
    }
    const matrix = new THREE.Matrix4();
    return Array.from(cells).flatMap(([id, cell]) => {
      const trunk = new THREE.InstancedMesh(shared.trunk, shared.bark, cell.length);
      const foliage = new THREE.InstancedMesh(shared.foliage, shared.leaves, cell.length);
      trunk.name = `tree-trunks-${id}`;
      foliage.name = `tree-crowns-${id}`;
      cell.forEach(({ x, z }, i) => {
        const y = groundAt(x, z);
        trunk.setMatrixAt(i, matrix.makeTranslation(x, y + 1.1, z));
        foliage.setMatrixAt(i, matrix.makeTranslation(x, y + 3, z));
      });
      // A tight bound lets the view and shadow frusta reject whole cells independently.
      for (const mesh of [trunk, foliage]) {
        mesh.castShadow = true;
        mesh.raycast = skipTreeRaycast;
        mesh.matrixAutoUpdate = false;
        mesh.computeBoundingSphere();
      }
      return [trunk, foliage];
    });
  }, [trees, groundAt, shared]);
  useEffect(() => () => meshes.forEach((mesh) => mesh.dispose()), [meshes]);
  useEffect(() => () => Object.values(shared).forEach((resource) => resource.dispose()), [shared]);

  if (trees.length === 0) return null;

  return (
    <group name="trees" dispose={null}>
      {meshes.map((mesh) => <primitive key={mesh.name} object={mesh} />)}
    </group>
  );
};
