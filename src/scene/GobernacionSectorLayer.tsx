import { useEffect, useMemo, useState } from "react";
import { Group, LoadingManager, Mesh } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { degToRad } from "../domain/math";
import type { Vec2 } from "../domain/types";
import { inspectGlb } from "../persistence/modelAsset";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { applySurfaceMaterials } from "./materials/surfaceMaterials";
import { disposeBuildingModel } from "./modelLoader";
import { loadElementTemplate, loadUrbanElementCatalog } from "./props/urbanElements";

interface Anchor3D {
  x: number;
  y: number;
  z: number;
}

interface AnchoredGlbAsset {
  id: string;
  glbPath: string;
  anchor: Anchor3D;
}

interface UrbanElementPlacement {
  id: string;
  glbPath: string;
  worldPosition: Vec2;
  rotationDeg: number;
  scale: number;
  localLiftM?: number;
}

interface GobernacionManifest {
  bridgeStructures: AnchoredGlbAsset[];
  environmentAssets: AnchoredGlbAsset[];
  reusedUrbanElements: UrbanElementPlacement[];
}

const baseUrl = import.meta.env.BASE_URL;

async function loadAnchoredGlb(url: string, signal: AbortSignal): Promise<Group> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`No se pudo cargar el activo de Gobernación (${response.status}).`);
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
        child.castShadow = true;
        child.receiveShadow = true;
        child.raycast = () => null;
      }
    });
  } catch (error) {
    disposeBuildingModel(gltf.scene);
    throw error;
  }
  return gltf.scene;
}

function AnchoredStructureModel({ asset }: { asset: AnchoredGlbAsset }) {
  const [object, setObject] = useState<Group | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let loaded: Group | null = null;
    setObject(null);
    void loadAnchoredGlb(baseUrl + asset.glbPath, controller.signal)
      .then((scene) => {
        if (controller.signal.aborted) {
          disposeBuildingModel(scene);
          return;
        }
        loaded = scene;
        setObject(scene);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.warn(`No se pudo cargar la estructura ${asset.id}.`, error);
        }
      });
    return () => {
      controller.abort();
      if (loaded) disposeBuildingModel(loaded);
    };
  }, [asset.glbPath, asset.id]);

  if (!object) return null;
  const { x, y, z } = asset.anchor;
  return (
    <group name={asset.id} position={[x, y, z]} scale={[1, 1, 1]}>
      <primitive object={object} />
    </group>
  );
}

function GobernacionUrbanElement({ placement, template }: { placement: UrbanElementPlacement; template: Group }) {
  const groundAt = useWorldStore((s) => s.groundAt);
  const model = useMemo(() => template.clone(true), [template]);
  const { x, z } = placement.worldPosition;
  return (
    <group
      name={placement.id}
      position={[x, groundAt(x, z) + (placement.localLiftM ?? 0), z]}
      rotation={[0, degToRad(placement.rotationDeg), 0]}
      scale={placement.scale}
    >
      <primitive object={model} />
    </group>
  );
}

/**
 * Visual infrastructure (bridge substructures, Olaya civic environment, and street furniture)
 * for the Gobernación / Parque Olaya / Av. Belalcázar sector. Loaded from manifest without altering project saves.
 */
export function GobernacionSectorLayer() {
  const datasetId = useProjectStore((s) => s.project.metadata.datasetId);
  const [manifest, setManifest] = useState<GobernacionManifest>();
  const [templates, setTemplates] = useState<ReadonlyMap<string, Group>>(new Map());

  useEffect(() => {
    if (datasetId !== "pereira-ampliada") {
      setManifest(undefined);
      setTemplates(new Map());
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      const response = await fetch(baseUrl + "models/zones/gobernacion/manifest.json", { signal });
      if (!response.ok) throw new Error("No se pudo cargar el manifiesto de Gobernación.");
      const data = (await response.json()) as GobernacionManifest;
      if (signal.aborted) return;
      setManifest(data);

      const catalog = await loadUrbanElementCatalog();
      const byPath = new Map(catalog.map(({ id, glbPath }) => [glbPath, id]));
      const paths = [...new Set(data.reusedUrbanElements.map(({ glbPath }) => glbPath))];
      await Promise.all(
        paths.map(async (path) => {
          const id = byPath.get(path);
          if (!id) throw new Error("Elemento urbano de Gobernación no disponible: " + path);
          const template = await loadElementTemplate(id);
          if (!signal.aborted) setTemplates((current) => new Map(current).set(path, template));
        })
      );
    })().catch((error: unknown) => {
      if (!signal.aborted) console.warn("Capa visual de Gobernación incompleta.", error);
    });
    return () => controller.abort();
  }, [datasetId]);

  const elementGroups = useMemo(() => {
    if (!manifest) return [];
    const grouped = new Map<string, UrbanElementPlacement[]>();
    for (const item of manifest.reusedUrbanElements) {
      const list = grouped.get(item.glbPath);
      if (list) list.push(item);
      else grouped.set(item.glbPath, [item]);
    }
    return [...grouped.entries()];
  }, [manifest]);

  if (datasetId !== "pereira-ampliada" || !manifest) return null;

  return (
    <group name="gobernacion-sector">
      <group name="gobernacion-bridge-substructures">
        {manifest.bridgeStructures.map((asset) => (
          <AnchoredStructureModel key={asset.id} asset={asset} />
        ))}
      </group>
      <group name="gobernacion-environment-assets">
        {manifest.environmentAssets.map((asset) => (
          <AnchoredStructureModel key={asset.id} asset={asset} />
        ))}
      </group>
      <group name="gobernacion-urban-elements">
        {elementGroups.map(([glbPath, placements]) => {
          const template = templates.get(glbPath);
          if (!template) return null;
          return (
            <group key={glbPath} name={`gobernacion-elements:${glbPath}`}>
              {placements.map((placement) => (
                <GobernacionUrbanElement key={placement.id} placement={placement} template={template} />
              ))}
            </group>
          );
        })}
      </group>
    </group>
  );
}
