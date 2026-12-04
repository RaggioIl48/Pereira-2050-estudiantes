import React, { useMemo } from "react";
import { isImmersive, useEditorStore } from "../state/editorStore";
import { useWorldStore } from "../state/worldStore";
import { BuildingsLayer } from "./BuildingsLayer";
import { Ground } from "./Ground";
import { PlacementGhost } from "./PlacementGhost";
import { PlacedPropsLayer } from "./PlacedPropsLayer";
import { PlantingGhost } from "./PlantingGhost";
import { RoadEditing } from "./RoadEditing";
import { BridgeStructures, Landmarks, RoadsLayer } from "./RoadsLayer";
import { PlazaBolivarLayer } from "./PlazaBolivarLayer";
import { CiudadVictoriaPlazaLayer } from "./CiudadVictoriaPlazaLayer";
import { CircunvalarAssetsLayer } from "./CircunvalarAssetsLayer";
import { GobernacionSectorLayer } from "./GobernacionSectorLayer";
import { LaRebecaSectorLayer } from "./LaRebecaSectorLayer";
import { ParqueArboledaSectorLayer } from "./ParqueArboledaSectorLayer";
import { ParqueLibertadSectorLayer } from "./ParqueLibertadSectorLayer";
import { ArboledaPinaresLayer } from "./ArboledaPinaresLayer";
import { PinaresAlamosLayer } from "./PinaresAlamosLayer";
import { UtpAccessSectorLayer } from "./UtpAccessSectorLayer";
import { ParqueElLagoSectorLayer } from "./ParqueElLagoSectorLayer";
import { CorredorTerminalSectorLayer } from "./CorredorTerminalSectorLayer";
import { StreetLifeLayer } from "./StreetLifeLayer";
import { TreesLayer } from "./TreesLayer";
import { ViewControls } from "./ViewControls";
import { VehiclePreview } from "./VehiclePreview";
import { UrbanElementsPreview } from "./UrbanElementsPreview";
import { TrafficLayer } from "./TrafficLayer";
import { PostEffects } from "./rendering/PostEffects";
import { readQualitySettings } from "./rendering/renderQuality";
import { SceneEnvironment } from "./rendering/SceneEnvironment";
import { SunLight } from "./rendering/SunLight";
import { PerfProbe, perfProbeEnabled } from "./rendering/PerfProbe";
import { CollisionSync } from "./CollisionSync";
import { CollisionDebugLayer } from "./debug/CollisionDebugLayer";
import { collisionDebugEnabled } from "./debug/collisionDebugFlag";

const HORIZON = "#bed8ec";

export const SceneContents: React.FC = () => {
  const status = useWorldStore((s) => s.status);
  const viewMode = useEditorStore((s) => s.viewMode);
  const layers = useEditorStore((s) => s.layers);
  const isWorld = status === "ready";
  const showVehiclePreview = useEditorStore(s => s.showVehiclePreview);
  const showUrbanElementsPreview = useEditorStore((s) => s.showUrbanElementsPreview);
  const quality = useMemo(() => readQualitySettings(), []);
  const probe = useMemo(() => perfProbeEnabled(), []);
  const collisionDebug = useMemo(() => collisionDebugEnabled(), []);

  return (
    <>
      {probe && <PerfProbe />}
      <SceneEnvironment background={quality.skyBackground && isWorld && viewMode !== "top"} fallbackColor={HORIZON} />
      {isWorld && viewMode !== "top" && <fog attach="fog" args={[HORIZON, 900, 4200]} />}
      <hemisphereLight args={["#dfeaf5", "#5b5a4c", 0.45]} />
      <SunLight castShadow={quality.shadows} mapSize={quality.shadowMapSize} />
      <directionalLight position={[-300, 220, -300]} color="#b8d2e8" intensity={0.28} />

      {/* Solids follow the project, whatever layers, sectors or levels of detail are drawn. */}
      <CollisionSync />
      {collisionDebug && isWorld && <CollisionDebugLayer />}
      <Ground />
      {layers.roads && <RoadsLayer />}
      {layers.buildings && <BuildingsLayer />}
      <TreesLayer />
      {isWorld && <PlacedPropsLayer />}
      <PlacementGhost />
      {isWorld && <PlantingGhost />}
      {layers.roads && <RoadEditing />}
      {isWorld && layers.roads && <BridgeStructures />}
      {isWorld && <PlazaBolivarLayer furniture={!quality.streetLife} />}
      {isWorld && <CiudadVictoriaPlazaLayer />}
      {isWorld && <CircunvalarAssetsLayer />}
      {isWorld && <GobernacionSectorLayer />}
      {isWorld && <LaRebecaSectorLayer />}
      {isWorld && <ParqueArboledaSectorLayer />}
      {isWorld && <ParqueLibertadSectorLayer />}
      {isWorld && layers.roads && <ArboledaPinaresLayer />}
      {isWorld && <PinaresAlamosLayer />}
      {isWorld && <UtpAccessSectorLayer />}
      {isWorld && <ParqueElLagoSectorLayer />}
      {isWorld && <CorredorTerminalSectorLayer />}
      {isWorld && quality.streetLife && <StreetLifeLayer />}
      {isWorld && <Landmarks showLabels={!isImmersive(viewMode) && layers.placeLabels} />}
      {showVehiclePreview && <VehiclePreview />}
      {showUrbanElementsPreview && <UrbanElementsPreview />}
      {isWorld && <TrafficLayer />}
      <ViewControls />
      {quality.ambientOcclusion && <PostEffects msaa={quality.msaa} />}
    </>
  );
};
