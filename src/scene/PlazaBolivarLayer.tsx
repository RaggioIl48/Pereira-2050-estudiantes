import React, { useEffect, useMemo } from "react";
import { DoubleSide } from "three";
import { PLAZA_BOLIVAR_AREA_ID, plazaFurnitureLayout } from "../domain/world/plazaBolivar";
import { plazaPlace } from "../domain/world/places";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { buildPlazaPublicSpaceGeometry } from "./geometry/plazaBolivar/plazaPublicSpace";
import { buildPlazaContactShadows, buildPlazaPaving } from "./geometry/plazaBolivar/plazaPaving";
import { stylePlazaPaving } from "./geometry/plazaBolivar/plazaMaterials";

/**
 * Plaza paving, and, unless the Blender street props replace them (`furniture={false}`), the light
 * planters, trees, benches and lamps with painted contact shadows.
 */
export const PlazaBolivarLayer: React.FC<{ furniture?: boolean }> = ({ furniture = true }) => {
  const areas = useProjectStore((s) => s.project.areas);
  const roads = useProjectStore((s) => s.project.roads);
  const showRoads = useEditorStore((s) => s.layers.roads);
  const groundAt = useWorldStore((s) => s.groundAt);
  const plazaArea = useMemo(
    () => areas.find((a) => a.id === PLAZA_BOLIVAR_AREA_ID || (a.type === "plaza" && /Bol[ií]var/.test(a.label ?? ""))),
    [areas]
  );
  const monumentCenter = useMemo(() => plazaPlace(areas), [areas]);

  const geometry = useMemo(() => {
    if (!plazaArea || !monumentCenter) return null;
    return buildPlazaPublicSpaceGeometry(plazaArea, monumentCenter, groundAt);
  }, [plazaArea, monumentCenter, groundAt]);
  const paving = useMemo(() =>
    plazaArea ? buildPlazaPaving(plazaArea, showRoads ? roads : [], groundAt) : null,
  [plazaArea, roads, showRoads, groundAt]);
  const shadows = useMemo(() => {
    if (!plazaArea || !monumentCenter) return null;
    const layout = plazaFurnitureLayout(plazaArea, monumentCenter);
    return buildPlazaContactShadows([
      { point: monumentCenter, radius: 5.5, opacity: 0.31 },
      ...layout.trees.map((point) => ({ point, radius: point.canopyRadius * 1.14, opacity: 0.33 })),
      ...layout.planters.map((point) => ({ point, radius: point.width * 0.58, opacity: 0.26 })),
    ], groundAt);
  }, [plazaArea, monumentCenter, groundAt]);

  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => () => paving?.dispose(), [paving]);
  useEffect(() => () => shadows?.dispose(), [shadows]);
  if (!geometry || !paving || !shadows) return null;

  return (
    <group name="plaza-bolivar-pilot">
      <mesh name="plaza-paving" geometry={paving} raycast={() => null} receiveShadow>
        <meshStandardMaterial onBeforeCompile={stylePlazaPaving} roughness={0.91} />
      </mesh>
      {furniture && (
        <>
          <mesh name="plaza-bolivar-furniture" geometry={geometry} raycast={() => null} castShadow receiveShadow>
            <meshStandardMaterial vertexColors roughness={0.79} side={DoubleSide} />
          </mesh>
          <mesh name="plaza-contact-shadows" geometry={shadows} raycast={() => null}>
            <meshBasicMaterial transparent vertexColors depthWrite={false} />
          </mesh>
        </>
      )}
    </group>
  );
};
