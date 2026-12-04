import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DirectionalLight, Group, LoadingManager } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { inspectGlb } from "../persistence/modelAsset";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import {
  disposeOptimizedAsset,
  InstancedUrbanElementSet,
  optimizeEnvironmentAsset,
  type UrbanElementPlacement,
} from "./laRebecaInstancing";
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

interface ParqueLibertadManifest {
  environmentAssets: AnchoredGlbAsset[];
  reusedUrbanElements: UrbanElementPlacement[];
}

const baseUrl = import.meta.env.BASE_URL;

async function loadAnchoredGlb(url: string, signal: AbortSignal): Promise<Group> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`No se pudo cargar el activo de Parque de la Libertad (${response.status}).`);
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
    return optimizeEnvironmentAsset(gltf.scene);
  } finally {
    disposeBuildingModel(gltf.scene);
  }
}

function AnchoredEnvironmentModel({ asset }: { asset: AnchoredGlbAsset }) {
  const [object, setObject] = useState<Group | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let loaded: Group | null = null;
    setObject(null);
    void loadAnchoredGlb(baseUrl + asset.glbPath, controller.signal)
      .then((scene) => {
        if (controller.signal.aborted) {
          disposeOptimizedAsset(scene);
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
      if (loaded) disposeOptimizedAsset(loaded);
    };
  }, [asset.glbPath, asset.id]);

  if (!object) return null;
  const { x, y, z } = asset.anchor;
  return (
    <group name={asset.id} position={[x, y, z]} scale={[1, 1, 1]}>
      <primitive object={object} dispose={null} />
    </group>
  );
}

/**
 * Visual environment asset (Parque de la Libertad & Monumento al Estudiante) and reused
 * instanced urban canopy/lighting for the Parque de la Libertad sector.
 * Loaded from manifest without altering project saves.
 */
export function ParqueLibertadSectorLayer() {
  const datasetId = useProjectStore((s) => s.project.metadata.datasetId);
  const groundAt = useWorldStore((s) => s.groundAt);
  const [manifest, setManifest] = useState<ParqueLibertadManifest>();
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
      const response = await fetch(baseUrl + "models/zones/parque-libertad/manifest.json", { signal });
      if (!response.ok) throw new Error("No se pudo cargar el manifiesto de Parque de la Libertad.");
      const data = (await response.json()) as ParqueLibertadManifest;
      if (signal.aborted) return;
      setManifest(data);

      const catalog = await loadUrbanElementCatalog();
      const byPath = new Map(catalog.map(({ id, glbPath }) => [glbPath, id]));
      const paths = [...new Set(data.reusedUrbanElements.map(({ glbPath }) => glbPath))];
      const entries = await Promise.all(
        paths.map(async (path) => {
          const id = byPath.get(path);
          if (!id) throw new Error("Elemento urbano de Parque de la Libertad no disponible: " + path);
          const template = await loadElementTemplate(id);
          return [path, template] as const;
        })
      );
      if (!signal.aborted) setTemplates(new Map(entries));
    })().catch((error: unknown) => {
      if (!signal.aborted) console.warn("Capa visual de Parque de la Libertad incompleta.", error);
    });
    return () => controller.abort();
  }, [datasetId]);

  const urbanSet = useMemo(() => {
    if (!manifest) return null;
    const requiredPaths = [...new Set(manifest.reusedUrbanElements.map(({ glbPath }) => glbPath))];
    if (requiredPaths.some((path) => !templates.has(path))) return null;
    return new InstancedUrbanElementSet(manifest.reusedUrbanElements, templates, groundAt, "parque-libertad-urban-elements");
  }, [manifest, templates, groundAt]);

  useEffect(() => {
    if (!urbanSet) return;
    return () => urbanSet.dispose();
  }, [urbanSet]);

  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const sunRef = useRef<DirectionalLight | null>(null);

  useLayoutEffect(() => {
    if (!urbanSet) return;
    if (!sunRef.current || !sunRef.current.parent) {
      sunRef.current = (scene.getObjectByName("sun") as DirectionalLight | undefined) ?? null;
    }
    const light = sunRef.current;
    const casting = Boolean(light?.castShadow && gl.shadowMap.enabled);
    urbanSet.update(camera, light, casting);
  }, [urbanSet, camera, scene, gl]);

  useFrame(({ camera: frameCamera, scene: frameScene, gl: frameGl }) => {
    if (!urbanSet) return;
    if (!sunRef.current || !sunRef.current.parent) {
      sunRef.current = (frameScene.getObjectByName("sun") as DirectionalLight | undefined) ?? null;
    }
    const light = sunRef.current;
    const casting = Boolean(light?.castShadow && frameGl.shadowMap.enabled);
    urbanSet.update(frameCamera, light, casting);
  });

  if (datasetId !== "pereira-ampliada" || !manifest) return null;

  return (
    <group name="parque-libertad-sector">
      <group name="parque-libertad-environment-assets">
        {manifest.environmentAssets.map((asset) => (
          <AnchoredEnvironmentModel key={asset.id} asset={asset} />
        ))}
      </group>
      {urbanSet && <primitive object={urbanSet.group} dispose={null} />}
    </group>
  );
}
