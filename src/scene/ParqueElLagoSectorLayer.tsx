import { useEffect, useMemo, useState } from "react";
import { Box3, Group, LoadingManager, Mesh } from "three";
import type { BufferGeometry, Material, Mesh as MeshType } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { PropInstance, PropKind } from "../domain/world/streetLife";
import { headingRotation } from "../domain/world/streetLife";
import {
  PARQUE_EL_LAGO_ANCHOR, PARQUE_EL_LAGO_GLB, parkFurniture, parkTrees, type TreeVariant,
} from "../domain/world/parqueElLago";
import { inspectGlb } from "../persistence/modelAsset";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { applySurfaceMaterials } from "./materials/surfaceMaterials";
import { disposeBuildingModel } from "./modelLoader";
import { loadPropLibrary, type PropLibrary, type PropPart } from "./props/propLibrary";
import { loadElementTemplate } from "./props/urbanElements";
import { mergedPropMeshes } from "./StreetLifeLayer";

const baseUrl = import.meta.env.BASE_URL;

/** Urban-elements library models that stand in for the species of the UTP botanical inventory. */
const TREE_ELEMENT: Record<Exclude<TreeVariant, "palm">, string> = {
  "guayacan-rosado": "arbol-guayacan-rosado",
  "guayacan-amarillo": "arbol-guayacan-amarillo",
  canopy: "arbol-urbano-alcorque",
};
/** Variant slots of the synthetic `tree` kind (see `parkLibrary`). */
const TREE_SLOT: Record<Exclude<TreeVariant, "palm">, number> = { "guayacan-rosado": 0, "guayacan-amarillo": 1, canopy: 2 };

/** Park surfaces at or near plaza level, or see-through: they receive shadows, but casting them only adds shadow-pass draw calls. */
const FLAT_SURFACES = new Set(["Stone_b3a998", "Curb_9d998f", "Grass_5e8d3a", "Paint_9ba35a", "Paint_9ca67c", "GlassRail_dfeff2"]);
const WATER = "Paint_9ca67c";
let water: Material | undefined;

/**
 * The lake sheet sits 3 cm over the flat terrain (which cannot be cut under the basin); a polygon
 * offset keeps it in front of the terrain at any distance. One shared instance, never disposed.
 */
function waterMaterial(source: Material): Material {
  if (!water) {
    water = source.clone();
    water.polygonOffset = true;
    water.polygonOffsetFactor = -2;
    water.polygonOffsetUnits = -2;
    water.userData.shared = true;
  }
  return water;
}

async function loadParkGlb(url: string, signal: AbortSignal): Promise<Group> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Parque El Lago: no se pudo cargar el modelo (${response.status}).`);
  const buffer = await response.arrayBuffer();
  inspectGlb(buffer);
  const manager = new LoadingManager();
  manager.setURLModifier((resourceUrl) => {
    if (!resourceUrl.startsWith("data:") && !resourceUrl.startsWith("blob:")) {
      throw new Error("El modelo contiene recursos externos.");
    }
    return resourceUrl;
  });
  const gltf = await new GLTFLoader(manager).parseAsync(buffer, "");
  try {
    applySurfaceMaterials(gltf.scene);
    gltf.scene.traverse((child) => {
      if (child instanceof Mesh) {
        const name = (child.material as Material).name;
        child.castShadow = !FLAT_SURFACES.has(name);
        child.receiveShadow = true;
        child.raycast = () => null;
        if (name === WATER) child.material = waterMaterial(child.material as Material);
      }
    });
  } catch (error) {
    disposeBuildingModel(gltf.scene);
    throw error;
  }
  return gltf.scene;
}

/** The meshes of a template as prop parts (geometry in the template's frame, library material name). */
function partsOf(template: Group): PropPart[] {
  template.updateMatrixWorld(true);
  const parts: PropPart[] = [];
  template.traverse((child) => {
    if (!(child as MeshType).isMesh) return;
    const mesh = child as MeshType;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    parts.push({ geometry: (mesh.geometry as BufferGeometry).clone().applyMatrix4(mesh.matrixWorld), material: material?.name || "Paint_cccccc" });
  });
  return parts;
}

function heightOf(parts: readonly PropPart[]): number {
  const box = new Box3();
  for (const part of parts) {
    part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox) box.union(part.geometry.boundingBox);
  }
  return Math.max(0.1, box.max.y - Math.min(0, box.min.y));
}

/**
 * Library for this sector: palms, benches, lamps and bins of the street-prop library plus the library
 * trees, mapped onto the `tree` kind so one merge pass (and one draw call per surface kind) draws them all.
 */
async function parkLibrary(): Promise<{ library: PropLibrary; heights: Map<string, number> }> {
  const street = await loadPropLibrary();
  const library: PropLibrary = new Map();
  for (const kind of ["palm", "bench", "lamp", "bin"]) {
    const variants = street.get(kind);
    if (variants) library.set(kind, variants);
  }
  const trees: PropPart[][] = [];
  for (const [variant, id] of Object.entries(TREE_ELEMENT)) {
    trees[TREE_SLOT[variant as keyof typeof TREE_SLOT]] = partsOf(await loadElementTemplate(id));
  }
  library.set("tree", trees);
  const heights = new Map<string, number>();
  for (const [kind, variants] of library) variants.forEach((parts, i) => heights.set(`${kind}:${i}`, heightOf(parts)));
  return { library, heights };
}

function treeInstances(heights: ReadonlyMap<string, number>): PropInstance[] {
  return parkTrees().map((t) => {
    const [kind, variant]: [PropKind, number] = t.variant === "palm" ? ["palm", t.id % 3] : ["tree", TREE_SLOT[t.variant]];
    const native = heights.get(`${kind}:${variant}`) ?? t.heightM;
    return {
      kind, variant, x: t.x, z: t.z, lift: 0, rotation: ((t.id * 7919) % 628) / 100,
      scale: Math.min(1.9, Math.max(0.6, t.heightM / native)),
    };
  });
}

function furnitureInstances(): PropInstance[] {
  const { benches, lamps, bins } = parkFurniture();
  const at = (kind: PropKind, p: { x: number; z: number; facing: number }, variant = 0): PropInstance => ({
    kind, variant, x: p.x, z: p.z, lift: 0.04, rotation: headingRotation(Math.cos(p.facing), Math.sin(p.facing)), scale: 1,
  });
  return [...benches.map((p) => at("bench", p)), ...lamps.map((p) => at("lamp", p)), ...bins.map((p) => at("bin", p))];
}

/**
 * Parque El Lago Uribe Uribe: the Blender plaza/lake model at its OSM anchor plus inventory trees and
 * promenade furniture, merged into a handful of draw calls. Decoration over the dataset buildings that
 * the zone system already replaces (church, Unidad Administrativa, cafe, Megabús stations).
 */
export function ParqueElLagoSectorLayer() {
  const datasetId = useProjectStore((s) => s.project.metadata.datasetId);
  const groundAt = useWorldStore((s) => s.groundAt);
  const [park, setPark] = useState<Group | null>(null);
  const [lib, setLib] = useState<Awaited<ReturnType<typeof parkLibrary>> | null>(null);
  const active = datasetId === "pereira-ampliada";

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    let loaded: Group | null = null;
    void loadParkGlb(baseUrl + PARQUE_EL_LAGO_GLB, controller.signal)
      .then((scene) => {
        if (controller.signal.aborted) return disposeBuildingModel(scene);
        loaded = scene;
        setPark(scene);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn("Parque El Lago: modelo no disponible.", error);
      });
    parkLibrary()
      .then((result) => {
        if (!controller.signal.aborted) setLib(result);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn("Parque El Lago: vegetación y mobiliario no disponibles.", error);
      });
    return () => {
      controller.abort();
      if (loaded) disposeBuildingModel(loaded);
      setPark(null);
    };
  }, [active]);

  const meshes = useMemo(
    () => (lib ? mergedPropMeshes(lib.library, [...treeInstances(lib.heights), ...furnitureInstances()], groundAt) : []),
    [lib, groundAt]
  );
  useEffect(() => () => meshes.forEach((mesh) => mesh.geometry.dispose()), [meshes]);

  if (!active) return null;
  const { x, z } = PARQUE_EL_LAGO_ANCHOR;
  return (
    <group name="parque-el-lago-sector">
      {park && (
        <group name="parque-el-lago" position={[x, groundAt(x, z), z]}>
          <primitive object={park} />
        </group>
      )}
      <group name="parque-el-lago-vegetation-and-furniture">
        {meshes.map((mesh) => (
          <primitive key={mesh.uuid} object={mesh} />
        ))}
      </group>
    </group>
  );
}
