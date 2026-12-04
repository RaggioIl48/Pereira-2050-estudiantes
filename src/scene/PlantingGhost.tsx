import React, { useEffect, useMemo, useState } from "react";
import { Mesh, type Group } from "three";
import { Html } from "@react-three/drei";
import { TREE_SPACING_M } from "../domain/propPlacement";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { previewTree } from "./plantActions";
import { loadElementTemplate } from "./props/urbanElements";

const ignoreRays = () => undefined;

/**
 * Preview of the tree before it is planted: the real model on the spot under the cursor, inside a ring that
 * is green where it can be planted and red, with the reason, where it cannot.
 */
export const PlantingGhost: React.FC = () => {
  const activeTool = useEditorStore((s) => s.activeTool);
  const elementId = useEditorStore((s) => s.plantElementId);
  const cursor = useEditorStore((s) => s.cursorGroundPoint);
  const groundAt = useWorldStore((s) => s.groundAt);
  // Planting a tree changes the project; the preview must be judged against the new state.
  useProjectStore((s) => s.project.props);
  const [template, setTemplate] = useState<{ id: string; model: Group } | null>(null);

  useEffect(() => {
    if (activeTool !== "plantTree") return;
    let cancelled = false;
    loadElementTemplate(elementId)
      .then((model) => !cancelled && setTemplate({ id: elementId, model }))
      .catch((error: unknown) => console.warn("Elemento urbano no disponible.", error));
    return () => {
      cancelled = true;
    };
  }, [activeTool, elementId]);

  const model = useMemo(() => {
    if (template?.id !== elementId) return null;
    const clone = template.model.clone(true);
    clone.traverse((child) => {
      child.raycast = ignoreRays;
      if (child instanceof Mesh) child.castShadow = false;
    });
    return clone;
  }, [template, elementId]);

  if (activeTool !== "plantTree" || !cursor) return null;
  const { spot, check } = previewTree({ x: cursor.x, z: cursor.z });
  const y = groundAt(spot.x, spot.z);
  const color = check.ok ? "#22c55e" : "#ef4444";

  return (
    <group position={[spot.x, y, spot.z]} name="planting-ghost">
      {model && check.ok && <primitive object={model} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]} raycast={ignoreRays}>
        <ringGeometry args={[TREE_SPACING_M / 2 - 0.15, TREE_SPACING_M / 2, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} depthWrite={false} />
      </mesh>
      {!check.ok && (
        <Html position={[0, 2.2, 0]} center pointerEvents="none">
          <div className="ghost-overlap-hint" data-testid="planting-hint">
            {check.message}
          </div>
        </Html>
      )}
    </group>
  );
};
