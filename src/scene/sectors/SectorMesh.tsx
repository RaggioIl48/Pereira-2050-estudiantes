import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { buildSectorCells, disposeSectorCells, updateSectorLevels } from "./sectorMeshes";
import type { SectorLevel } from "./sectorLod";
import { readSectorSettings } from "./sectorSettings";

interface SectorMeshProps {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  /** Material indices dropped by sectors at the `far` level. */
  farDrop?: ReadonlySet<number>;
  receiveShadow?: boolean;
  castShadow?: boolean;
}

const HYSTERESIS = 0.05;
const viewer = new THREE.Vector3();
const forward = new THREE.Vector3();

/**
 * A territory-wide, non-pickable mesh drawn by sectors (SECTORES-1): each cell is culled by the
 * camera frustum, hidden beyond the fog and drawn without its fine detail from `farFrom` on.
 * With `?sectors=0` it renders the source mesh whole, exactly as before.
 *
 * It reads a derived geometry and never the editable project: hiding a sector changes no data.
 */
export const SectorMesh: React.FC<SectorMeshProps> = ({ name, geometry, material, farDrop, receiveShadow, castShadow }) => {
  const settings = useMemo(() => readSectorSettings(), []);
  const groupRef = useRef<THREE.Group>(null);
  const counts = useRef<Record<SectorLevel, number>>({ near: 0, far: 0, hidden: 0 });
  const cells = useMemo(
    () => (settings.enabled ? buildSectorCells(geometry, material, { name, cellSize: settings.cellSize, farDrop, receiveShadow, castShadow }) : []),
    // Not `material`: a material change is applied below without re-partitioning.
    [settings, geometry, name, farDrop, receiveShadow, castShadow]
  );
  useEffect(() => {
    for (const cell of cells) cell.mesh.material = material;
  }, [cells, material]);
  useEffect(() => () => disposeSectorCells(cells), [cells]);
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.userData.sectorStats = () => ({ cells: cells.length, cellSize: settings.cellSize, ...counts.current });
  }, [cells, settings]);

  useFrame(({ camera, scene }) => {
    if (!cells.length) return;
    camera.getWorldPosition(viewer);
    camera.getWorldDirection(forward);
    const fogFar = scene.fog instanceof THREE.Fog ? scene.fog.far : null;
    counts.current = updateSectorLevels(cells, viewer.x, viewer.y, viewer.z, {
      hideBeyond: settings.hideBeyondFog ? fogFar : null,
      farFrom: fogFar !== null && settings.farLevel && farDrop?.size ? settings.farFrom : null,
      hysteresis: HYSTERESIS,
    }, forward);
  });

  if (!settings.enabled) {
    return <mesh name={name} geometry={geometry} material={material} raycast={() => null} receiveShadow={receiveShadow} castShadow={castShadow} />;
  }
  return (
    <group name={name} ref={groupRef}>
      {cells.map((cell) => <primitive key={cell.mesh.uuid} object={cell.mesh} />)}
    </group>
  );
};
