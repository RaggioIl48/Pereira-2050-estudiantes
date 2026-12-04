import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Grid } from "@react-three/drei";
import { ThreeEvent } from "@react-three/fiber";
import { WORLD_BOUNDS, BUILDING_DEFAULTS, GRID_SNAP_STEP } from "../domain/constants";
import { addBuilding, rotateBuilding } from "../domain/commands/buildings";
import { generateBuildingId } from "../domain/ids";
import { snapToGrid } from "../domain/math";
import { raycastTerrain, TerrainGrid } from "../domain/terrain";
import { Area, Building, Vec2, Waterway, WorldBounds } from "../domain/types";
import { worldFootprint } from "../domain/geometry/footprint";
import { footprintsOverlap } from "../domain/geometry/overlap";
import { demolishRoadById } from "../state/demolish";
import { nearestRoad, snapToNetwork } from "../domain/roadTool";
import { addRoadDraftPoint } from "./roadDraftActions";
import { plantTreeAt } from "./plantActions";
import { isImmersive, useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { exceedsDragThreshold, ScreenPoint } from "./interaction/dragThreshold";
import { MATECANA } from "../domain/world/airport";
import { PLAZA_BOLIVAR_AREA_ID, PLAZA_GRID_ANGLE_DEG, polygonCentroid } from "../domain/world/plazaBolivar";
import { buildTerrainTiles } from "./rendering/terrainTiles";

function useGroundClick() {
  const pointerDown = useRef<ScreenPoint | null>(null);
  return {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      if (e.button === 0) pointerDown.current = { x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const editor = useEditorStore.getState();
      if (editor.hoverBuildingId !== null) editor.setHoverBuildingId(null);
      const point = { x: e.point.x, z: e.point.z };
      if (editor.activeTool === "createBuilding" || editor.activeTool === "plantTree") {
        editor.setCursorGroundPoint({ x: e.point.x, y: e.point.y, z: e.point.z });
      } else if (editor.cursorGroundPoint !== null) {
        editor.setCursorGroundPoint(null);
      }
      if (editor.activeTool === "createRoad") {
        editor.setRoadSnap(snapToNetwork(useProjectStore.getState().project, point));
      }
      if (editor.activeTool === "demolish") {
        const id = nearestRoad(useProjectStore.getState().project, point)?.roadId ?? null;
        if (id !== editor.hoverRoadId) editor.setHoverRoadId(id);
      }
    },
    onPointerLeave: () => {
      const editor = useEditorStore.getState();
      if (editor.cursorGroundPoint !== null) editor.setCursorGroundPoint(null);
      if (editor.hoverBuildingId !== null) editor.setHoverBuildingId(null);
      if (editor.hoverRoadId !== null) editor.setHoverRoadId(null);
      if (editor.roadSnap !== null) editor.setRoadSnap(null);
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      if (e.button !== 0 || !pointerDown.current) return;
      const dragged = exceedsDragThreshold(pointerDown.current, { x: e.clientX, y: e.clientY });
      pointerDown.current = null;
      const editor = useEditorStore.getState();
      if (dragged || editor.isDragging || isImmersive(editor.viewMode)) return;
      const store = useProjectStore.getState();
      const point = { x: e.point.x, z: e.point.z };

      if (editor.activeTool === "createRoad") {
        addRoadDraftPoint(snapToNetwork(store.project, point));
        return;
      }

      if (editor.activeTool === "plantTree") {
        // The tool stays active so a student can plant several trees; a refused spot simply does nothing.
        plantTreeAt(point);
        return;
      }

      if (editor.activeTool === "createBuilding") {
        const snapX = snapToGrid(e.point.x, GRID_SNAP_STEP);
        const snapZ = snapToGrid(e.point.z, GRID_SNAP_STEP);
        const defaults = BUILDING_DEFAULTS[editor.newBuildingType];
        const candidate: Building = {
          id: "temp",
          type: editor.newBuildingType,
          position: { x: snapX, z: snapZ },
          rotationDeg: editor.ghostRotationDeg,
          ...defaults,
        };
        const ghostFp = worldFootprint(candidate);
        const nearby = store.project.buildings.filter(
          (b) => Math.hypot(b.position.x - snapX, b.position.z - snapZ) < 150
        );
        if (nearby.some((b) => footprintsOverlap(ghostFp, worldFootprint(b)))) return;
        const id = generateBuildingId();
        // Placing and rotating is one gesture, so it is one undo step.
        store.beginTransaction();
        store.dispatch(addBuilding, editor.newBuildingType, { x: snapX, z: snapZ }, id);
        if (editor.ghostRotationDeg !== 0) store.dispatch(rotateBuilding, id, editor.ghostRotationDeg);
        store.commitTransaction();
        // P9: tool remains active and the newly placed building is NOT selected
        return;
      }

      if (editor.activeTool === "demolish") {
        if (editor.layers.roads) {
          const hit = nearestRoad(store.project, point);
          if (hit) {
            if (demolishRoadById(hit.roadId)) {
              const sel = editor.selection;
              if ((sel?.kind === "road" && sel.id === hit.roadId) || (sel?.kind === "roadNode" && sel.roadId === hit.roadId)) {
                editor.clearSelection();
              }
            }
            editor.setHoverRoadId(null);
          }
        }
        return;
      }

      const road = editor.layers.roads ? nearestRoad(store.project, point) : null;
      if (road) editor.setSelection({ kind: "road", id: road.roadId });
      else editor.clearSelection();
    },
  };
}

const AREA_COLORS: Record<Area["type"], string> = {
  plaza: "#cfc3ab", // tono de adoquín / losas de plaza
  manzana: "#b8b2a5",
  parque: "#6da054", // verde parque
  verde: "#568742", // verde zonas verdes (más oscuro / denso)
  agua: "#4f86b0",
};
const BASE_GROUND = "#8fa47f";
const TEXTURE_WIDTH = 4096;
const RIVER_WIDTH_M: Record<string, number> = { river: 16, stream: 5 };

/** Parks, plazas and rivers painted on the terrain: sharper than geometry, and free of z-fighting. */
function paintGround(areas: readonly Area[], waterways: readonly Waterway[], bounds: WorldBounds, airport: boolean): THREE.CanvasTexture {
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  const canvas = document.createElement("canvas");
  canvas.width = TEXTURE_WIDTH;
  canvas.height = Math.round((TEXTURE_WIDTH * depth) / width);
  const context = canvas.getContext("2d")!;
  const scale = canvas.width / width;
  const px = (p: Vec2): [number, number] => [(p.x - bounds.minX) * scale, (p.z - bounds.minZ) * scale];
  const trace = (points: readonly Vec2[]) => {
    context.beginPath();
    points.forEach((p, i) => (i === 0 ? context.moveTo(...px(p)) : context.lineTo(...px(p))));
  };

  context.fillStyle = BASE_GROUND;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const order: Area["type"][] = ["verde", "parque", "plaza", "agua"];
  for (const type of order) {
    context.fillStyle = AREA_COLORS[type];
    for (const area of areas) {
      if (area.type !== type) continue;
      trace(area.polygon);
      context.closePath();
      context.fill();
      if (area.id === PLAZA_BOLIVAR_AREA_ID) {
        const center = polygonCentroid(area.polygon);
        const [cx, cz] = px(center);
        const angleRad = (-PLAZA_GRID_ANGLE_DEG * Math.PI) / 180;
        context.save();
        trace(area.polygon);
        context.closePath();
        context.clip();
        context.translate(cx, cz);
        context.rotate(angleRad);

        // Subtle stone grid and warm terracotta-stone bands characteristic of Plaza de Bolívar
        context.strokeStyle = "#b9ac92";
        context.lineWidth = Math.max(0.8, 0.45 * scale);
        for (let offset = -48; offset <= 48; offset += 8) {
          context.beginPath();
          context.moveTo(offset * scale, -56 * scale);
          context.lineTo(offset * scale, 56 * scale);
          context.stroke();
          context.beginPath();
          context.moveTo(-56 * scale, offset * scale);
          context.lineTo(56 * scale, offset * scale);
          context.stroke();
        }

        // Cross-axial pedestrian promenades in lighter granite tone
        context.fillStyle = "#dbd1bc";
        context.fillRect(-54 * scale, -5.5 * scale, 108 * scale, 11 * scale);
        context.fillRect(-5.5 * scale, -54 * scale, 11 * scale, 108 * scale);

        // Central circular/octagonal esplanade framing the Bolívar Desnudo
        context.fillStyle = "#e2d9c5";
        context.beginPath();
        context.arc(0, 0, 11.2 * scale, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = "#9d8f75";
        context.lineWidth = Math.max(1, 0.7 * scale);
        context.stroke();
        context.restore();
        context.fillStyle = AREA_COLORS[type];
      }
      if (area.id === "area_osm_r6038771") {
        const center = polygonCentroid(area.polygon);
        const [cx, cz] = px(center);
        const angleRad = (-PLAZA_GRID_ANGLE_DEG * Math.PI) / 180;
        context.save();
        trace(area.polygon);
        context.closePath();
        context.clip();
        context.translate(cx, cz);
        context.rotate(angleRad);

        // Bandas contemporáneas de adoquín y concreto claro de Plaza Cívica Ciudad Victoria
        context.fillStyle = "#dfd7c4";
        context.fillRect(-52 * scale, -72 * scale, 104 * scale, 144 * scale);
        context.fillStyle = "#c7bca5";
        for (let zOff = -66; zOff <= 66; zOff += 12) {
          context.fillRect(-50 * scale, zOff * scale, 100 * scale, 3.2 * scale);
        }

        // Eje cívico central norte-sur (conexión Lucy Tejada / Estación Victoria -> Av. Ferrocarril)
        context.fillStyle = "#e8e1d1";
        context.fillRect(-13 * scale, -70 * scale, 26 * scale, 140 * scale);

        // Espejo de agua rectangular bioclimático en sector norte-central
        context.fillStyle = "#cfc6b2";
        context.fillRect(-9.2 * scale, -44 * scale, 18.4 * scale, 28 * scale);
        context.fillStyle = "#4b84ad";
        context.fillRect(-7.8 * scale, -42.5 * scale, 15.6 * scale, 25 * scale);
        context.fillStyle = "#6ca1c6";
        context.fillRect(-6.8 * scale, -41.5 * scale, 13.6 * scale, 2.2 * scale);

        // Gradas / anfiteatro cívico escalonado en el sector sur-central
        const tiers = [
          { r: 24, color: "#cbc0aa" },
          { r: 19, color: "#d7ceba" },
          { r: 14, color: "#e3dccb" },
          { r: 9, color: "#ede7d8" },
        ];
        for (const tier of tiers) {
          context.fillStyle = tier.color;
          context.beginPath();
          context.arc(0, 18 * scale, tier.r * scale, 0, Math.PI * 2);
          context.fill();
        }
        context.strokeStyle = "#a89d85";
        context.lineWidth = Math.max(0.8, 0.55 * scale);
        for (const tier of tiers) {
          context.beginPath();
          context.arc(0, 18 * scale, tier.r * scale, 0, Math.PI * 2);
          context.stroke();
        }

        context.restore();
        context.fillStyle = AREA_COLORS[type];
      }
    }
  }
  context.strokeStyle = AREA_COLORS.agua;
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const waterway of waterways) {
    context.lineWidth = (RIVER_WIDTH_M[waterway.kind] ?? 5) * scale;
    trace(waterway.points);
    context.stroke();
  }

  if (airport) {
    context.fillStyle = "#92999d";
    trace(MATECANA.apron); context.closePath(); context.fill();
    context.lineCap = "butt";
    context.strokeStyle = "#555e64";
    context.lineWidth = 20*scale;
    trace(MATECANA.taxiway); context.stroke();
    context.strokeStyle = "#e9bd43";
    context.lineWidth = Math.max(0.6,0.4*scale);
    trace(MATECANA.taxiway); context.stroke();
    context.strokeStyle = "#303a42";
    context.lineWidth = MATECANA.width*scale;
    trace(MATECANA.runway); context.stroke();
    context.strokeStyle = "#f4f2df";
    context.lineWidth = Math.max(0.8,1.5*scale);
    context.setLineDash([30*scale,20*scale]);
    trace(MATECANA.runway); context.stroke();
    context.setLineDash([]);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const skipTileRaycast: THREE.Mesh["raycast"] = () => undefined;

const TerrainMesh: React.FC<{ grid: TerrainGrid }> = ({ grid }) => {
  const project = useProjectStore((s) => s.project);
  const handlers = useGroundClick();
  const tiles = useMemo(() => buildTerrainTiles(grid), [grid]);
  const texture = useMemo(
    () => paintGround(project.areas, project.waterways ?? [], project.metadata.bounds ?? WORLD_BOUNDS,
      project.metadata.datasetId === "pereira-ampliada"),
    [project.areas, project.waterways, project.metadata.bounds, project.metadata.datasetId]
  );
  const material = useMemo(() => new THREE.MeshLambertMaterial({ map: texture }), [texture]);
  useEffect(() => () => tiles.forEach((tile) => tile.dispose()), [tiles]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => texture.dispose(), [texture]);

  // Query the authoritative height field once for the whole group, even when a render tile is culled.
  const raycast = useMemo(() => {
    return function (this: THREE.Group, raycaster: THREE.Raycaster, intersects: THREE.Intersection[]) {
      const { origin, direction } = raycaster.ray;
      const hit = raycastTerrain(grid, [origin.x, origin.y, origin.z], [direction.x, direction.y, direction.z]);
      if (hit) {
        intersects.push({ distance: hit.distance, point: new THREE.Vector3(...hit.point), object: this });
      }
    };
  }, [grid]);

  return (
    <group name="terrain" raycast={raycast} dispose={null} {...handlers}>
      {tiles.map((tile) => (
        <mesh key={tile.id} geometry={tile} material={material} raycast={skipTileRaycast} receiveShadow matrixAutoUpdate={false} />
      ))}
    </group>
  );
};

const FlatGround: React.FC = () => {
  const handlers = useGroundClick();
  return (
    <group name="ground">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} {...handlers}>
        <planeGeometry args={[WORLD_BOUNDS.size, WORLD_BOUNDS.size]} />
        <meshLambertMaterial color="#f1f5f9" />
      </mesh>
      <Grid
        position={[0, 0.001, 0]}
        args={[WORLD_BOUNDS.size, WORLD_BOUNDS.size]}
        cellSize={5}
        cellThickness={0.6}
        cellColor="#cbd5e1"
        sectionSize={25}
        sectionThickness={1.2}
        sectionColor="#94a3b8"
        fadeDistance={300}
        fadeStrength={1.5}
      />
    </group>
  );
};

export const Ground: React.FC = () => {
  const terrain = useWorldStore((s) => s.terrain);
  return terrain ? <TerrainMesh grid={terrain} /> : <FlatGround />;
};
