import React, { useEffect, useLayoutEffect, useState } from "react";
import { Group } from "three";
import type { CathedralPlacement } from "./geometry/cathedralModel";
import { ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { Building, ModelAsset } from "../domain/types";
import { demolishBuildingById } from "../state/demolish";
import { degToRad } from "../domain/math";
import { foundationPlan } from "../domain/geometry/foundation";
import { OKO_TOWER_ID } from "../domain/world/pinaresAlamosSector";
import { UTP_EDIFICIO_1_ID, UTP_EDIFICIO_1A_ID } from "../domain/world/utpAccessSector";

const SLOPE_FOUNDATION_LANDMARKS = new Set([OKO_TOWER_ID, UTP_EDIFICIO_1_ID, UTP_EDIFICIO_1A_ID]);
import { modelMaterialMap } from "../domain/buildingAppearance";
import { applyLibraryMaterials, restoreOwnMaterials } from "./materials/libraryMaterials";
import { isImmersive, useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { useGroundDrag } from "./interaction/useGroundDrag";
import { registerCameraLandmark } from "./interaction/cameraCollision";
import { loadBuildingModel, disposeBuildingModel } from "./modelLoader";

export const ModelBuilding: React.FC<{
  building: Building;
  asset?: ModelAsset;
  bundledObject?: Group;
  bundledPlacement?: CathedralPlacement;
  cameraSolid?: boolean;
}> = ({
  building,
  asset,
  bundledObject,
  bundledPlacement,
  cameraSolid,
}) => {
  const [object, setObject] = useState<Group | null>(null);
  const [error, setError] = useState("");
  const selection = useEditorStore((s) => s.selection);
  const hovered = useEditorStore((s) => s.hoverBuildingId === building.id);
  const selected = selection?.kind === "building" && selection.id === building.id;
  const groundAt = useWorldStore((s) => s.groundAt);
  const exterior = bundledObject ?? object;
  const placement = bundledObject ? bundledPlacement : undefined;
  const rotationRad = placement ? placement.rotationRad : degToRad(building.rotationDeg);
  const centre = placement ? placement.centre : building.position;
  const [width, height, depth] = placement ? placement.size : [building.width, building.height, building.depth];
  const y = groundAt(centre.x, centre.z);
  // The long nave is uphill from its entrance: seat the exterior at the street-facing end. An imported
  // model is never deformed: it stands on the flat floor of its separate foundation (SPRINT-2).
  const baseY = placement
    ? (SLOPE_FOUNDATION_LANDMARKS.has(building.id)
        ? foundationPlan(building, groundAt).floorY
        : Math.min(y, groundAt(placement.entrance.x, placement.entrance.z)) - placement.sink)
    : foundationPlan(building, groundAt).floorY;
  const drag = useGroundDrag(building.id, building.position, baseY);
  useLayoutEffect(() => {
    if (cameraSolid && bundledObject) return registerCameraLandmark(building.id, bundledObject);
  }, [cameraSolid, bundledObject, building.id, centre.x, centre.z, width, height, depth, rotationRad, baseY]);
  useEffect(() => {
    if (!asset) return;
    let cancelled = false;
    let loaded: Group | null = null;
    setObject(null);
    setError("");
    void loadBuildingModel(asset)
      .then((result) => {
        if (cancelled) {
          disposeBuildingModel(result.object);
          return;
        }
        loaded = result.object;
        setObject(loaded);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(String(reason));
      });
    return () => {
      cancelled = true;
      if (loaded) {
        restoreOwnMaterials(loaded);
        disposeBuildingModel(loaded);
      }
    };
  }, [asset]);
  // The user's model materials (4B): only buildings with an appearance; other imported models keep theirs.
  const materialKey = building.appearance ? JSON.stringify(modelMaterialMap(building)) : "";
  useEffect(() => {
    if (!object || !materialKey) return;
    applyLibraryMaterials(object, JSON.parse(materialKey) as Record<string, string>);
  }, [object, materialKey]);
  const down = (event: ThreeEvent<PointerEvent>) => {
    const editor = useEditorStore.getState();
    if (event.button !== 0 || isImmersive(editor.viewMode)) return;
    if (editor.activeTool === "demolish") {
      event.stopPropagation();
      if (demolishBuildingById(building.id) && selected) editor.clearSelection();
      editor.setHoverBuildingId(null);
      return;
    }
    if (editor.activeTool !== "select") return;
    event.stopPropagation();
    if (selected) drag.onPointerDown(event);
    else editor.selectBuilding(building.id);
  };
  return (
    <group
      name={`model-building-${building.id}`}
      position={[centre.x, baseY, centre.z]}
      rotation={[0, rotationRad, 0]}
      onPointerDown={down}
      onPointerMove={(event) => {
        if (useEditorStore.getState().activeTool === "demolish") {
          event.stopPropagation();
          useEditorStore.getState().setHoverBuildingId(building.id);
        } else if (selected) drag.onPointerMove(event);
      }}
    >
      {exterior ? (
        <group scale={[width, height, depth]}>
          <primitive object={exterior} dispose={null} />
        </group>
      ) : (
        <mesh position={[0, building.height / 2, 0]}>
          <boxGeometry args={[building.width, building.height, building.depth]} />
          <meshLambertMaterial color="#94a3b8" wireframe={!error} />
        </mesh>
      )}
      {(selected || hovered) && (
        <mesh position={[0, height / 2, 0]} raycast={() => null}>
          <boxGeometry
            args={[width + 0.15, height + 0.15, depth + 0.15]}
          />
          <meshBasicMaterial color={hovered ? "#dc2626" : "#0284c7"} wireframe />
        </mesh>
      )}
      {error && selected && (
        <Html position={[0, height + 2, 0]}>
          <div role="alert">
            No se pudo mostrar {asset?.name}: {error}
          </div>
        </Html>
      )}
    </group>
  );
};

export const ModelBuildingsLayer: React.FC = () => {
  const buildings = useProjectStore((s) => s.project.buildings);
  const models = useProjectStore((s) => s.project.models);
  return (
    <group name="model-buildings">
      {buildings.map((building) => {
        const asset = building.modelId ? models?.[building.modelId] : undefined;
        return asset ? <ModelBuilding key={building.id} building={building} asset={asset} /> : null;
      })}
    </group>
  );
};
