import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { TerrainGrid } from "../domain/terrain";
import { buildPilotMarkings } from "../domain/geometry/pilotMarkings";
import { buildPilotSidewalks, type PilotSidewalks, type StreetPatch } from "../domain/geometry/pilotSidewalks";
import { buildPilotStreetPlan, type PilotStreetPlan } from "../domain/geometry/pilotStreetPlan";
import type { RoadSurface } from "../domain/geometry/roadSurface";
import type { StreetKitManifest } from "../domain/world/streetKit";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { createStreetKitMaterials, type StreetKitMaterials } from "./materials/streetKitMaterials";
import { readQualitySettings } from "./rendering/renderQuality";

export interface StreetKit {
  manifest: StreetKitManifest;
  materials: StreetKitMaterials;
}

export function useStreetKit(enabled: boolean): StreetKit | null {
  const [kit, setKit] = useState<StreetKit | null>(null);
  useEffect(() => {
    if (!enabled) {
      setKit(null);
      return;
    }
    const request = new AbortController();
    let materials: StreetKitMaterials | undefined;
    void fetch(`${import.meta.env.BASE_URL}textures/street-kit/textures-manifest.json`, { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Street kit manifest: HTTP ${response.status}`);
        return await response.json() as StreetKitManifest;
      })
      .then((manifest) => {
        if (request.signal.aborted) return;
        materials = createStreetKitMaterials(manifest);
        setKit({ manifest, materials });
      })
      .catch((error: unknown) => {
        if (!request.signal.aborted) console.warn("Could not load the Circunvalar street kit.", error);
      });
    return () => {
      request.abort();
      materials?.dispose();
    };
  }, [enabled]);
  return enabled ? kit : null;
}

export function usePilotStreetPlan() {
  const roads = useProjectStore((s) => s.project.roads);
  const junctions = useProjectStore((s) => s.project.junctions);
  const streets = useWorldStore((s) => s.streets);
  return useMemo(() => buildPilotStreetPlan(roads, junctions ?? [], streets ?? undefined), [roads, junctions, streets]);
}

export function usePilotSidewalks(plan: PilotStreetPlan | undefined, levelled: RoadSurface | undefined) {
  const streets = useWorldStore((s) => s.streets);
  const groundAt = useWorldStore((s) => s.groundAt);
  const buildings = useProjectStore((s) => s.project.buildings);
  const areas = useProjectStore((s) => s.project.areas);
  const dragging = useEditorStore((s) => s.isDragging);
  const enabled = useMemo(() => readQualitySettings().streetSections, []);
  const last = useRef<PilotSidewalks>();
  return useMemo(() => {
    if (!enabled || !streets || !plan) return (last.current = undefined);
    if (dragging && last.current) return last.current;
    return (last.current = buildPilotSidewalks(plan, streets, buildings, areas, groundAt, levelled));
  }, [enabled, streets, plan, buildings, areas, groundAt, levelled, dragging]);
}

const StreetPatchMesh: React.FC<{
  name: string; patch: StreetPatch; material: THREE.Material; terrain?: TerrainGrid;
}> = ({ name, patch, material, terrain }) => {
  const geometry = useMemo(() => {
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.Float32BufferAttribute(patch.positions, 3));
    let uvs = patch.uvs;
    if (terrain) {
      const width = (terrain.cols - 1) * terrain.cellSize, length = (terrain.rows - 1) * terrain.cellSize;
      uvs = patch.uvs.map((value, i) => i % 2 === 0
        ? (value - terrain.minX) / width
        : 1 + (value + terrain.minZ) / length);
    }
    result.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    result.computeVertexNormals();
    return result;
  }, [patch, terrain]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (!patch.positions.length) return null;
  return <mesh name={name} geometry={geometry} material={material} receiveShadow raycast={() => null} />;
};

function useVergeMaterial(): THREE.MeshLambertMaterial | undefined {
  const scene = useThree((s) => s.scene);
  const terrain = useWorldStore((s) => s.terrain);
  const areas = useProjectStore((s) => s.project.areas);
  const waterways = useProjectStore((s) => s.project.waterways);
  const bounds = useProjectStore((s) => s.project.metadata.bounds);
  const [material, setMaterial] = useState<THREE.MeshLambertMaterial>();
  useEffect(() => {
    const ground = terrain && scene.getObjectByName("terrain");
    const original = ground instanceof THREE.Mesh ? ground.material : undefined;
    if (!(original instanceof THREE.MeshLambertMaterial)) {
      setMaterial(undefined);
      return;
    }
    const verge = original.clone();
    verge.side = THREE.DoubleSide;
    setMaterial(verge);
    return () => verge.dispose();
  }, [scene, terrain, areas, waterways, bounds]);
  return material;
}

export const PilotStreetDetails: React.FC<{
  plan: PilotStreetPlan; levelled: RoadSurface | undefined; kit: StreetKit;
}> = ({ plan, levelled, kit }) => {
  const { manifest, materials } = kit;
  const terrain = useWorldStore((s) => s.terrain);
  const vergeMaterial = useVergeMaterial();
  const streets = useWorldStore((s) => s.streets);
  const groundAt = useWorldStore((s) => s.groundAt);
  const sidewalks = usePilotSidewalks(plan, levelled);
  const markings = useMemo(() => streets && buildPilotMarkings(plan, streets, manifest, levelled, groundAt), [plan, streets, manifest, levelled, groundAt]);
  return (
    <group name="circunvalar-street-details">
      {sidewalks && (["concrete", "curb"] as const).map((finish) => (
        <StreetPatchMesh key={finish} name={`circunvalar-${finish}`} patch={sidewalks.patches[finish]} material={materials[finish]} />
      ))}
      {sidewalks && <StreetPatchMesh name="circunvalar-verge" patch={sidewalks.patches.verge}
        material={vergeMaterial ?? materials.verge} terrain={vergeMaterial && terrain ? terrain : undefined} />}
      {markings && [...markings.patches].map(([id, patch]) => (
        <StreetPatchMesh key={id} name={id} patch={patch} material={materials.decals.get(id)!} />
      ))}
    </group>
  );
};

export const JunctionStreetDetails: React.FC<{ details: PilotSidewalks; kit: StreetKit | null }> = ({ details, kit }) => {
  const terrain = useWorldStore((s) => s.terrain);
  const vergeMaterial = useVergeMaterial();
  const fallback = useMemo(() => {
    const make = (color: string) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
    return { concrete: make("#a9a69d"), curb: make("#8d8a80"), verge: make("#73785c") };
  }, []);
  useEffect(() => () => Object.values(fallback).forEach((material) => material.dispose()), [fallback]);
  const materials = kit?.materials ?? fallback;
  return (
    <group name="junction-street-details">
      {(["concrete", "curb"] as const).map((finish) => (
        <StreetPatchMesh key={finish} name={`junction-${finish}`} patch={details.patches[finish]} material={materials[finish]} />
      ))}
      <StreetPatchMesh name="junction-verge" patch={details.patches.verge}
        material={vergeMaterial ?? materials.verge} terrain={vergeMaterial && terrain ? terrain : undefined} />
    </group>
  );
};
