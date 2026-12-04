import { circunvalarFurniture } from "./circunvalarFurniture";
import { resolveZones, ZONES } from "../domain/world/zones";
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { PropInstance, layoutZoneStreetLife } from "../domain/world/streetLife";
import { GroundFn } from "../domain/terrain";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { groupMaterial, materialGroupKey, vertexColour } from "./materials/surfaceMaterials";
import { loadPropLibrary, PropLibrary } from "./props/propLibrary";

const DUMMY = new THREE.Object3D();
const vertex = new THREE.Vector3();
const normal = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();

interface Batch {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
}

/**
 * The props are static, so they are merged into one mesh per material group (tint in vertex
 * colours): a dozen draw calls instead of one per prop part. Decoration only: no editor clicks.
 */
export function mergedPropMeshes(library: PropLibrary, instances: readonly PropInstance[], groundAt: GroundFn): THREE.Mesh[] {
  const batches = new Map<string, Batch>();
  for (const p of instances) {
    const parts = library.get(p.kind)?.[p.variant];
    if (!parts) continue;
    DUMMY.position.set(p.x, groundAt(p.x, p.z) + p.lift, p.z);
    DUMMY.rotation.set(0, p.rotation, 0);
    DUMMY.scale.setScalar(p.scale);
    DUMMY.updateMatrix();
    normalMatrix.getNormalMatrix(DUMMY.matrix);
    for (const part of parts) {
      const key = materialGroupKey(part.material);
      const colour = vertexColour(part.material);
      let batch = batches.get(key);
      if (!batch) {
        batch = { positions: [], normals: [], uvs: [], colors: [] };
        batches.set(key, batch);
      }
      const geometry = part.geometry;
      const position = geometry.getAttribute("position");
      const normals = geometry.getAttribute("normal");
      const uv = geometry.getAttribute("uv");
      const index = geometry.getIndex();
      const count = index ? index.count : position.count;
      for (let k = 0; k < count; k++) {
        const i = index ? index.getX(k) : k;
        vertex.fromBufferAttribute(position, i).applyMatrix4(DUMMY.matrix);
        batch.positions.push(vertex.x, vertex.y, vertex.z);
        if (normals) normal.fromBufferAttribute(normals, i).applyMatrix3(normalMatrix).normalize();
        else normal.set(0, 1, 0);
        batch.normals.push(normal.x, normal.y, normal.z);
        batch.uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
        batch.colors.push(colour.r, colour.g, colour.b);
      }
    }
  }
  const meshes: THREE.Mesh[] = [];
  for (const [key, batch] of batches) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(batch.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(batch.normals, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(batch.uvs, 2));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(batch.colors, 3));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, groupMaterial(key));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.raycast = () => undefined;
    mesh.name = `street-life-${key}`;
    meshes.push(mesh);
  }
  return meshes;
}

/**
 * Vegetation, furniture, pedestrians and vehicles around Plaza de Bolívar (Blender prop library,
 * CC0 textures). Placed from the plaza, roads and building outlines; placed again after edits.
 */
export const StreetLifeLayer: React.FC = () => {
  const areas = useProjectStore((s) => s.project.areas);
  const roads = useProjectStore((s) => s.project.roads);
  const buildings = useProjectStore((s) => s.project.buildings);
  const groundAt = useWorldStore((s) => s.groundAt);
  const isDragging = useEditorStore((s) => s.isDragging);
  const [library, setLibrary] = useState<PropLibrary | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadPropLibrary()
      .then((loaded) => {
        if (!cancelled) setLibrary(loaded);
      })
      .catch((error: unknown) => {
        if (!cancelled) console.warn("Objetos urbanos no disponibles.", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const zones = useMemo(() => resolveZones(ZONES, areas), [areas]);

  // A drag keeps the last layout; the props are placed again once the object is released.
  const [instances, setInstances] = useState<PropInstance[]>([]);
  useEffect(() => {
    if (isDragging) return;
    setInstances([...layoutZoneStreetLife(zones, areas, roads, buildings), ...circunvalarFurniture(areas)]);
  }, [zones, areas, roads, buildings, isDragging]);

  const meshes = useMemo(
    () => (library ? mergedPropMeshes(library, instances, groundAt) : []),
    [library, instances, groundAt]
  );
  useEffect(() => () => meshes.forEach((mesh) => mesh.geometry.dispose()), [meshes]);

  return (
    <group name="street-life">
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  );
};
