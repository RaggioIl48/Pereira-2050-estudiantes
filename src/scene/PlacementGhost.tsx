import React, { useMemo } from "react";
import { Edges, Html } from "@react-three/drei";
import { BUILDING_DEFAULTS, GRID_SNAP_STEP } from "../domain/constants";
import { snapToGrid, degToRad } from "../domain/math";
import { Building } from "../domain/types";
import { worldFootprint } from "../domain/geometry/footprint";
import { footprintsOverlap } from "../domain/geometry/overlap";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";

export const PlacementGhost: React.FC = () => {
  const activeTool = useEditorStore((s) => s.activeTool);
  const newBuildingType = useEditorStore((s) => s.newBuildingType);
  const ghostRotationDeg = useEditorStore((s) => s.ghostRotationDeg);
  const cursorPoint = useEditorStore((s) => s.cursorGroundPoint);
  const groundAt = useWorldStore((s) => s.groundAt);
  const buildings = useProjectStore((s) => s.project.buildings);

  const defaults = BUILDING_DEFAULTS[newBuildingType];

  const { snapX, snapZ, groundY, canPlace } = useMemo(() => {
    if (!cursorPoint) return { snapX: 0, snapZ: 0, groundY: 0, canPlace: false };
    const sx = snapToGrid(cursorPoint.x, GRID_SNAP_STEP);
    const sz = snapToGrid(cursorPoint.z, GRID_SNAP_STEP);
    const gy = groundAt ? groundAt(sx, sz) : cursorPoint.y;

    const ghostBuilding: Building = {
      id: "ghost",
      type: newBuildingType,
      position: { x: sx, z: sz },
      rotationDeg: ghostRotationDeg,
      ...defaults,
    };
    const ghostFp = worldFootprint(ghostBuilding);

    const nearby = buildings.filter(
      (b) => Math.hypot(b.position.x - sx, b.position.z - sz) < 150
    );
    const overlaps = nearby.some((b) => footprintsOverlap(ghostFp, worldFootprint(b)));

    return {
      snapX: sx,
      snapZ: sz,
      groundY: gy,
      canPlace: !overlaps,
    };
  }, [cursorPoint, newBuildingType, ghostRotationDeg, defaults, groundAt, buildings]);

  if (activeTool !== "createBuilding" || !cursorPoint) {
    return null;
  }

  const color = canPlace ? "#22c55e" : "#ef4444";
  const edgeColor = canPlace ? "#16a34a" : "#dc2626";

  return (
    <group position={[snapX, groundY + defaults.height / 2, snapZ]} rotation={[0, degToRad(ghostRotationDeg), 0]}>
      <mesh raycast={() => null}>
        <boxGeometry args={[defaults.width, defaults.height, defaults.depth]} />
        <meshStandardMaterial color={color} transparent opacity={0.45} depthWrite={false} />
        <Edges threshold={15} color={edgeColor} />
      </mesh>
      {!canPlace && (
        <Html position={[0, defaults.height / 2 + 1.5, 0]} center pointerEvents="none">
          <div className="ghost-overlap-hint" data-testid="ghost-overlap-hint">
            Hay un edificio aquí
          </div>
        </Html>
      )}
    </group>
  );
};
