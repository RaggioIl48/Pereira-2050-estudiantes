import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { bridgeSupports, computeBridgeDecks, PYLON_CROWN_OFFSET_M, PYLON_FOOT_OFFSET_M, PYLON_LEG_OFFSET_M, viaductStructure } from "../domain/geometry/bridges";
import { buildJunctionDetails } from "../domain/geometry/junctionDetails";
import { buildJunctionPavement } from "../domain/geometry/junctionPavement";
import { withClippedStreets } from "../domain/geometry/pilotStreetPlan";
import { CIRCUNVALAR_CORRIDOR_ROAD_IDS } from "../domain/world/circunvalarCorridor";
import { buildRoadMesh, type RoadMaterialKind } from "../domain/geometry/roadMesh";
import { approachHeights, sharedRoadSurface, type RoadSurface } from "../domain/geometry/roadSurface";
import { buildSidewalkMesh, layoutSidewalks, type SidewalkLayout } from "../domain/geometry/streetSection";
import { listPlaces, viaductRoads } from "../domain/world/places";
import { isBolivarMonument } from "../domain/world/plazaBolivar";
import { BOLIVAR_MODEL, BOLIVAR_MODEL_URL } from "../domain/world/zones";
import type { Building, UrbanProject } from "../domain/types";
import { buildBolivarGeometry } from "./geometry/landmarkGeometry";
import { landmarkPlacement } from "./geometry/cathedralModel";
import { disposeBuildingModel, loadBundledBuildingModel } from "./modelLoader";
import { ModelBuilding } from "./ModelBuildingsLayer";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { applySurfaceMaterials, surfaceMaterial, TEXTURE_MEAN_LUMINANCE } from "./materials/surfaceMaterials";
import { readQualitySettings } from "./rendering/renderQuality";
import { JunctionStreetDetails, PilotStreetDetails, usePilotSidewalks, usePilotStreetPlan, useStreetKit } from "./PilotStreetDetails";
import { SectorMesh } from "./sectors/SectorMesh";
import { STRUCTURE_BRIDGE_IDS } from "../domain/collision/structureColliders";
import { createTriangleSurface, WALKABLE_ROAD_KINDS } from "../domain/collision/meshSurface";
import { useCollisionStore } from "../state/collisionStore";

const PYLON_FINISH = "Concrete_96968c";
const PIER_CONCRETE = "#b5b1a7";
const PAVEMENT_CONTRAST = "#a6acb3";
const ROAD_MATERIAL_INDEX: Record<RoadMaterialKind, number> = { pavement: 0, fascia: 1, parapet: 2, embankment: 3, pilotPavement: 4, junctionPavement: 4 };
const FAR_DROPPED_ROAD_MATERIALS: ReadonlySet<number> = new Set([ROAD_MATERIAL_INDEX.embankment]);
const BRIDGE_FINISH_NAMES = ["Metal_b32c2a", "Paint_cacac0"];
/** Bridges whose piers are drawn by a structure asset; collisions use the same list. */
const GOBERNACION_BLENDER_BRIDGE_IDS = STRUCTURE_BRIDGE_IDS;

const PylonLeg: React.FC<{ fromY: number; fromZ: number; toY: number; toZ: number }> = ({
  fromY, fromZ, toY, toZ,
}) => {
  const dy = toY - fromY;
  const dz = toZ - fromZ;
  return (
    <mesh position={[0, (fromY + toY) / 2, (fromZ + toZ) / 2]}
      rotation={[Math.atan2(dz, dy), 0, 0]} raycast={() => null}>
      <boxGeometry args={[4, Math.hypot(dy, dz) + 0.5, 3.2]} />
      <primitive attach="material" object={surfaceMaterial(PYLON_FINISH)} dispose={null} />
    </mesh>
  );
};

/** Deck heights of the current network. Roads, supports and walking all read the same values. */
export function useBridgeDecks(): ReadonlyMap<string, number> {
  const roads = useProjectStore((s) => s.project.roads);
  const junctions = useProjectStore((s) => s.project.junctions);
  const groundAt = useWorldStore((s) => s.groundAt);
  const streets = useWorldStore((s) => s.streets);
  // With levelled streets, abutments start at the approach pavement instead of the bare ground.
  const levelledRoads = useMemo(() => readQualitySettings().levelledRoads, []);
  return useMemo(() => {
    const approaches = levelledRoads ? approachHeights(roads, junctions ?? [], groundAt, streets) : undefined;
    return computeBridgeDecks(roads, junctions ?? [], groundAt, approaches);
  }, [roads, junctions, groundAt, streets, levelledRoads]);
}

const NO_JUNCTIONS: readonly never[] = [];

/** Level profiles of every ordinary street (SPRINT-2), shared by the road mesh, overlays and the walker. */
export function useRoadSurface(): RoadSurface | undefined {
  const roads = useProjectStore((s) => s.project.roads);
  const junctions = useProjectStore((s) => s.project.junctions);
  const groundAt = useWorldStore((s) => s.groundAt);
  const streets = useWorldStore((s) => s.streets);
  const decks = useBridgeDecks();
  // `?levelled=0` drapes the streets on the terrain as before, for comparison and profiling.
  const enabled = useMemo(() => readQualitySettings().levelledRoads, []);
  return useMemo(() => (enabled ? sharedRoadSurface(roads, junctions ?? NO_JUNCTIONS, groundAt, decks, streets) : undefined),
    [enabled, roads, junctions, groundAt, decks, streets]);
}

/**
 * Re-derives the graded terrain after an edit to a graded street, never during a drag: the profile,
 * the terrain beside it and everything standing on it follow the editable nodes.
 */
export function useStreetGradingSync(): void {
  const roads = useProjectStore((s) => s.project.roads);
  const junctions = useProjectStore((s) => s.project.junctions);
  const dragging = useEditorStore((s) => s.isDragging);
  const status = useWorldStore((s) => s.status);
  useEffect(() => {
    if (dragging || status !== "ready") return;
    useWorldStore.getState().applyStreetGrades(roads, junctions ?? NO_JUNCTIONS);
  }, [roads, junctions, dragging, status]);
}

/**
 * Sidewalks of the graded streets, clipped by the current footprints and plazas. Kept as it was during
 * a drag; `?sections=0` switches them off for profiling.
 */
function useBaseSidewalkLayout(): SidewalkLayout | null {
  const streets = useWorldStore((s) => s.streets);
  const buildings = useProjectStore((s) => s.project.buildings);
  const areas = useProjectStore((s) => s.project.areas);
  const dragging = useEditorStore((s) => s.isDragging);
  const enabled = useMemo(() => readQualitySettings().streetSections, []);
  const last = useRef<SidewalkLayout | null>(null);
  return useMemo(() => {
    if (!enabled || !streets) return (last.current = null);
    if (dragging && last.current) return last.current;
    return (last.current = layoutSidewalks(streets, buildings, areas));
  }, [enabled, streets, buildings, areas, dragging]);
}

function useJunctionPavement(levelled: RoadSurface | undefined) {
  const roads = useProjectStore((s) => s.project.roads);
  const junctions = useProjectStore((s) => s.project.junctions);
  return useMemo(() => buildJunctionPavement(roads, junctions ?? NO_JUNCTIONS, levelled), [roads, junctions, levelled]);
}

function useJunctionDetails(plan: ReturnType<typeof buildJunctionPavement>) {
  const groundAt = useWorldStore((s) => s.groundAt);
  const roads = useProjectStore((s) => s.project.roads);
  const enabled = useMemo(() => readQualitySettings().streetSections, []);
  return useMemo(() => enabled && plan.junctions.length ? buildJunctionDetails(plan, groundAt, roads) : undefined,
    [enabled, plan, groundAt, roads]);
}

export function useSidewalkLayout(): SidewalkLayout | null {
  const base = useBaseSidewalkLayout();
  const surface = useRoadSurface();
  const pilot = usePilotSidewalks(usePilotStreetPlan(), surface);
  const junctions = useJunctionDetails(useJunctionPavement(surface));
  return useMemo(() => {
    const corridor = base && pilot;
    if (!corridor && !junctions) return base;
    return {
      roads: base?.roads ?? [],
      heightAt(x, z) {
        const height = Math.max(base?.heightAt(x, z) ?? -Infinity, corridor?.heightAt(x, z) ?? -Infinity,
          junctions?.heightAt(x, z) ?? -Infinity);
        return Number.isFinite(height) ? height : undefined;
      },
    };
  }, [base, pilot, junctions]);
}

const SIDEWALK_FINISH = "Sidewalk_b9b2a6";
const KERB_FINISH = "Curb_c9c6bd";

const StreetSidewalks: React.FC<{ textured: boolean }> = ({ textured }) => {
  const layout = useBaseSidewalkLayout();
  const geometry = useMemo(() => {
    if (!layout) return null;
    const mesh = buildSidewalkMesh(layout);
    if (mesh.indices.length === 0) return null;
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    result.setAttribute("color", new THREE.BufferAttribute(mesh.colors, 3));
    if (textured) result.setAttribute("uv", new THREE.BufferAttribute(planarUvs(mesh.positions), 2));
    result.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    mesh.materialGroups.forEach((group) => result.addGroup(group.start, group.count, group.kind === "sidewalk" ? 0 : 1));
    result.computeVertexNormals();
    return result;
  }, [layout, textured]);
  const materials = useMemo(() => {
    if (!textured) return null;
    return [SIDEWALK_FINISH, KERB_FINISH].map((name) => {
      const finish = surfaceMaterial(name).clone();
      finish.side = THREE.DoubleSide;
      return finish;
    });
  }, [textured]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => () => materials?.forEach((material) => material.dispose()), [materials]);
  if (!geometry) return null;
  if (materials) return <mesh name="street-sidewalks" geometry={geometry} material={materials} raycast={() => null} castShadow receiveShadow />;
  return (
    <mesh name="street-sidewalks" geometry={geometry} raycast={() => null} receiveShadow>
      <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
    </mesh>
  );
};

/** World-planar UVs in metres, so the asphalt texture tiles the same on every road. */
export function planarUvs(positions: Float32Array): Float32Array {
  const uvs = new Float32Array((positions.length / 3) * 2);
  for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
    uvs[j] = positions[i];
    uvs[j + 1] = -positions[i + 2];
  }
  return uvs;
}

/**
 * Asphalt with CC0 PBR maps (public/textures/asphalt_02). The colour map is normalised to a mean
 * of one and blended at 65%, so the road palette and markings keep their vertex colours and gain
 * grain, cracks and relief instead of turning uniformly dark.
 */
function createAsphaltMaterial(): THREE.MeshStandardMaterial {
  const base = surfaceMaterial("Asphalt_4a4b4d");
  const tile = (texture: THREE.Texture | null) => {
    if (!texture) return null;
    const copy = texture.clone();
    copy.repeat.set(1 / 5, 1 / 5);
    return copy;
  };
  const material = new THREE.MeshStandardMaterial({
    name: "road-asphalt",
    vertexColors: true,
    map: tile(base.map),
    normalMap: tile(base.normalMap),
    roughnessMap: tile(base.roughnessMap),
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  material.normalScale.set(0.8, 0.8);
  const normalise = (1 / TEXTURE_MEAN_LUMINANCE.asphalt_02).toFixed(4);
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "diffuseColor *= sampledDiffuseColor;",
      `diffuseColor.rgb *= mix(vec3(1.0), sampledDiffuseColor.rgb * ${normalise}, 0.65);`
    );
  };
  return material;
}

export const RoadsLayer: React.FC = () => {
  const roads = useProjectStore((s) => s.project.roads);
  const junctions = useProjectStore((s) => s.project.junctions);
  const groundAt = useWorldStore((s) => s.groundAt);
  const streets = useWorldStore((s) => s.streets);
  const decks = useBridgeDecks();
  const levelled = useRoadSurface();
  const plan = usePilotStreetPlan();
  const crossings = useJunctionPavement(levelled);
  const junctionDetails = useJunctionDetails(crossings);
  const kit = useStreetKit(plan !== undefined || crossings.junctions.length > 0);
  const pilot = kit ? plan : undefined;
  useStreetGradingSync();
  const textured = useMemo(() => readQualitySettings().detailedFacades, []);
  const materials = useMemo(() => {
    if (!textured) {
      if (!kit) return null;
      const ordinary = new THREE.MeshLambertMaterial({
        color: PAVEMENT_CONTRAST, vertexColors: true, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      return [ordinary, ordinary, ordinary, ordinary];
    }
    const finishes = BRIDGE_FINISH_NAMES.map((name) => {
      const finish = surfaceMaterial(name).clone();
      finish.side = THREE.DoubleSide;
      return finish;
    });
    // Embankments: plain earth and grass, without the asphalt grain or its polygon offset.
    const earth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    return [createAsphaltMaterial(), ...finishes, earth];
  }, [textured, kit]);
  useEffect(() => () => new Set(materials).forEach((material) => material.dispose()), [materials]);
  const roadMaterials = useMemo(() => materials && (kit ? [...materials, kit.materials.asphalt] : materials), [materials, kit]);

  // The graded Circunvalar corridor keeps the ordinary finish; its connecting streets are clipped to it.
  const meshPilot = useMemo(() => withClippedStreets(pilot, roads, junctions ?? NO_JUNCTIONS,
    CIRCUNVALAR_CORRIDOR_ROAD_IDS, streets ?? undefined), [pilot, roads, junctions, streets]);
  const mesh = useMemo(() => buildRoadMesh(roads, decks, groundAt, true, streets ?? undefined, levelled, meshPilot, crossings),
    [roads, decks, groundAt, streets, levelled, meshPilot, crossings]);
  // Bodies stand on the pavement drawn here (collision/meshSurface), not on a parallel model of it.
  useEffect(() => {
    const walkable = mesh.materialGroups.filter((g) => WALKABLE_ROAD_KINDS.has(g.kind));
    useCollisionStore.getState().setDrawnRoads({ roads, surface: createTriangleSurface(mesh.positions, mesh.indices, walkable) });
  }, [mesh, roads]);
  const geometry = useMemo(() => {
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    result.setAttribute("color", new THREE.BufferAttribute(mesh.colors, 3));
    if (textured || kit) result.setAttribute("uv", new THREE.BufferAttribute(planarUvs(mesh.positions), 2));
    result.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    if (kit) {
      const wear = new Float32Array(mesh.positions.length / 3);
      const coverage = new Float32Array(wear.length);
      const oldCrossings = pilot?.junctions.filter(({ arms }) => arms.length > 2) ?? [];
      const ends = pilot?.junctions.filter(({ arms }) => arms.filter(({ road }) => pilot.roads.has(road.id)).length === 1) ?? [];
      const smooth = (value: number) => {
        const t = Math.min(1, Math.max(0, value));
        return t * t * (3 - 2 * t);
      };
      for (const { start, count, kind } of mesh.materialGroups) {
        if (kind === "junctionPavement") {
          for (let i = start; i < start + count; i++) {
            const vertex = mesh.indices[i], x = mesh.positions[vertex * 3], z = mesh.positions[vertex * 3 + 2];
            const distance = Math.min(...crossings.junctions.map(({ position }) => Math.hypot(x - position.x, z - position.z)));
            coverage[vertex] = smooth((9 - distance) / 4);
            wear[vertex] = coverage[vertex] * 0.45;
          }
          continue;
        }
        if (kind !== "pilotPavement" || !pilot) continue;
        for (let i = start; i < start + count; i++) {
          const vertex = mesh.indices[i], x = mesh.positions[vertex * 3], z = mesh.positions[vertex * 3 + 2];
          const distance = Math.min(Infinity, ...oldCrossings.map(({ position }) => Math.hypot(x - position.x, z - position.z)));
          wear[vertex] = smooth((14 - distance) / 8);
          const fromEnd = Math.min(Infinity, ...ends.map(({ position }) => Math.hypot(x - position.x, z - position.z)));
          coverage[vertex] = smooth((fromEnd - 5.5) / 6);
          for (const { position, arms } of oldCrossings) {
            const dx = x - position.x, dz = z - position.z;
            if (Math.hypot(dx, dz) > 14) continue;
            const pilotArms = arms.filter(({ road }) => pilot.roads.has(road.id));
            const interior = Math.max(...pilotArms.map(({ road, outgoing }) =>
              road.width / 2 - Math.abs(dx * outgoing.z - dz * outgoing.x)));
            for (const { road, outgoing } of arms) {
              if (pilot.roads.has(road.id)) continue;
              const edge = Math.abs(dx * outgoing.z - dz * outgoing.x) - road.width / 2;
              if (dx * outgoing.x + dz * outgoing.z < 0) continue;
              const blend = smooth((3 - edge) / 3) * smooth((2.5 - interior) / 2.5);
              coverage[vertex] *= 1 - blend;
            }
          }
        }
      }
      result.setAttribute("asphaltWear", new THREE.BufferAttribute(wear, 1));
      result.setAttribute("asphaltCoverage", new THREE.BufferAttribute(coverage, 1));
    }
    if (textured || kit) {
      for (const group of mesh.materialGroups) {
        result.addGroup(group.start, group.count, group.kind === "junctionPavement" && !kit ? 0 : ROAD_MATERIAL_INDEX[group.kind]);
      }
    }
    result.computeVertexNormals();
    return result;
  }, [mesh, textured, pilot, kit, crossings]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const plainMaterial = useMemo(() => roadMaterials ? null : new THREE.MeshLambertMaterial({
    color: PAVEMENT_CONTRAST, vertexColors: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), [roadMaterials]);
  useEffect(() => () => plainMaterial?.dispose(), [plainMaterial]);

  if (roads.length === 0) return null;
  if (roadMaterials) {
    return (
      <>
        <SectorMesh name="roads" geometry={geometry} material={roadMaterials} farDrop={FAR_DROPPED_ROAD_MATERIALS} receiveShadow />
        <StreetSidewalks textured={textured} />
        {junctionDetails && <JunctionStreetDetails details={junctionDetails} kit={kit} />}
        {pilot && kit && <PilotStreetDetails plan={pilot} levelled={levelled} kit={kit} />}
      </>
    );
  }
  return (
    <>
      <SectorMesh name="roads" geometry={geometry} material={plainMaterial!} receiveShadow />
      <StreetSidewalks textured={false} />
      {junctionDetails && <JunctionStreetDetails details={junctionDetails} kit={kit} />}
    </>
  );
};

/** Piers of every bridge, plus the pylons and stays of the viaduct. Derived from the road data. */
export const BridgeStructures: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const groundAt = useWorldStore((s) => s.groundAt);
  const decks = useBridgeDecks();

  const supportRoads = useMemo(
    () =>
      project.metadata.datasetId === "pereira-ampliada"
        ? project.roads.filter((road) => !GOBERNACION_BLENDER_BRIDGE_IDS.has(road.id))
        : project.roads,
    [project.metadata.datasetId, project.roads]
  );
  const columns = useMemo(() => bridgeSupports(supportRoads, decks, groundAt), [supportRoads, decks, groundAt]);
  const structure = useMemo(
    () => viaductStructure(viaductRoads(project), decks, groundAt),
    [project, decks, groundAt]
  );

  const instanced = useMemo(() => {
    const geometry = new THREE.CylinderGeometry(1, 1, 1, 8);
    const material = new THREE.MeshLambertMaterial({ color: PIER_CONCRETE });
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, columns.length));
    const matrix = new THREE.Matrix4();
    columns.forEach((c, i) => {
      const height = c.top - c.bottom;
      matrix.makeScale(1.2, height, 1.2).setPosition(c.x, c.bottom + height / 2, c.z);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.count = columns.length;
    mesh.raycast = () => null;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }, [columns]);
  useEffect(
    () => () => {
      instanced.geometry.dispose();
      (instanced.material as THREE.Material).dispose();
      instanced.dispose();
    },
    [instanced]
  );

  const cables = useMemo(() => {
    const positions = new Float32Array(structure.cables.length * 6);
    structure.cables.forEach((c, i) => positions.set([...c.from, ...c.to], i * 6));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, [structure]);
  useEffect(() => () => cables.dispose(), [cables]);

  return (
    <group name="bridge-structures">
      <primitive object={instanced} />
      {structure.pylons.map((p, i) => (
        <group key={i} position={[p.x, p.deck, p.z]} rotation={[0, -p.angle, 0]}>
          {[-1, 1].map((side) => (
            <React.Fragment key={side}>
              <PylonLeg fromY={p.bottom - p.deck} fromZ={side * PYLON_FOOT_OFFSET_M}
                toY={0} toZ={side * PYLON_LEG_OFFSET_M} />
              <PylonLeg fromY={0} fromZ={side * PYLON_LEG_OFFSET_M}
                toY={p.top - p.deck} toZ={side * PYLON_CROWN_OFFSET_M} />
            </React.Fragment>
          ))}
          <mesh position={[0, p.top - p.deck - 1.4, 0]} raycast={() => null}>
            <boxGeometry args={[4, 2.8, PYLON_CROWN_OFFSET_M * 2 + 2]} />
            <primitive attach="material" object={surfaceMaterial(PYLON_FINISH)} dispose={null} />
          </mesh>
        </group>
      ))}
      <lineSegments geometry={cables} raycast={() => null}>
        <lineBasicMaterial color="#f4f2ec" />
      </lineSegments>
    </group>
  );
};

type LoadedModel = { object: THREE.Group; size: THREE.Vector3 };

/** The Blender monument (PLAZA-1), loaded once from the bundled GLB. */
function useBolivarModel(): LoadedModel | null {
  const [model, setModel] = useState<LoadedModel | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let loaded: THREE.Group | null = null;
    loadBundledBuildingModel(import.meta.env.BASE_URL + BOLIVAR_MODEL_URL, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) {
          disposeBuildingModel(result.object);
          return;
        }
        applySurfaceMaterials(result.object);
        loaded = result.object;
        setModel(result);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn("Se conserva el monumento procedural.", error);
      });
    return () => {
      controller.abort();
      if (loaded) disposeBuildingModel(loaded);
    };
  }, []);
  return model;
}

/**
 * The monument, an editable building of the project: it is selected, moved, turned and resized like
 * any model building. While the GLB loads, or if it fails, the procedural sculpture stands at the
 * same pose (guide §8.5); only the GLB takes clicks.
 */
const BolivarMonument: React.FC<{ monument: Building }> = ({ monument }) => {
  const models = useProjectStore((s) => s.project.models);
  if (!bundledBolivarShown(monument, models)) return null;
  return <BundledBolivar monument={monument} />;
};

/**
 * Whether the bundled monument (GLB or procedural stand-in) is drawn. A monument building that carries
 * its own imported model is drawn by ModelBuildingsLayer instead, so it keeps a single representation.
 */
export function bundledBolivarShown(monument: Building, models: UrbanProject["models"]): boolean {
  return !(monument.modelId && models?.[monument.modelId]);
}

const BundledBolivar: React.FC<{ monument: Building }> = ({ monument }) => {
  const groundAt = useWorldStore((s) => s.groundAt);
  const model = useBolivarModel();
  if (!model) {
    return (
      <ProceduralBolivar
        x={monument.position.x}
        z={monument.position.z}
        y={groundAt(monument.position.x, monument.position.z)}
        rotationDeg={monument.rotationDeg}
      />
    );
  }
  return (
    <ModelBuilding
      building={monument}
      bundledObject={model.object}
      bundledPlacement={landmarkPlacement(monument, BOLIVAR_MODEL, model.size)}
    />
  );
};

const ProceduralBolivar: React.FC<{ x: number; y: number; z: number; rotationDeg: number }> = ({
  x,
  y,
  z,
  rotationDeg,
}) => {
  const geometry = useMemo(buildBolivarGeometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh
      name="bolivar-desnudo"
      castShadow
      receiveShadow
      geometry={geometry}
      position={[x, y, z]}
      rotation={[0, (rotationDeg * Math.PI) / 180, 0]}
      raycast={() => null}
    >
      <meshLambertMaterial vertexColors />
    </mesh>
  );
};

/** The plaza sculpture remains visible while walking. Map labels are optional. */
export const Landmarks: React.FC<{ showLabels?: boolean }> = ({ showLabels = true }) => {
  const project = useProjectStore((s) => s.project);
  const groundAt = useWorldStore((s) => s.groundAt);
  const places = useMemo(() => listPlaces(project), [project]);
  const monument = useMemo(() => project.buildings.find(isBolivarMonument), [project.buildings]);

  return (
    <group name="landmarks">
      {monument && <BolivarMonument monument={monument} />}
      {showLabels && places.map((place) => (
        <Html key={place.id} position={[place.x, groundAt(place.x, place.z) + 45, place.z]} center zIndexRange={[5, 0]}>
          <div className="place-label" data-testid={`map-label-${place.id}`}>{place.label}</div>
        </Html>
      ))}
    </group>
  );
};
