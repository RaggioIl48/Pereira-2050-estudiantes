import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DirectionalLight, Group, LoadingManager } from "three";
import type { Camera, Scene, WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BUSETA_GLB, CORREDOR_MANIFEST, parkedBusetas } from "../domain/world/corredorTerminal";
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
import { loadVehicleTemplate } from "./vehicles/vehicleLibrary";

const baseUrl = import.meta.env.BASE_URL;

interface CorredorManifest {
  assets: Array<{ id: string; glbPath: string; kind: string; anchor?: { x: number; y: number; z: number } }>;
}

interface Apron {
  object: Group;
  anchor: { x: number; y: number; z: number };
}

async function fetchOk(url: string, signal: AbortSignal): Promise<Response> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Corredor Terminal: no se pudo cargar ${url} (${response.status}).`);
  return response;
}

/** The apron model (sidewalks, canopies, kiosk, station deck), merged by material family. */
async function loadApron(signal: AbortSignal): Promise<Apron> {
  const manifest = (await (await fetchOk(baseUrl + CORREDOR_MANIFEST, signal)).json()) as CorredorManifest;
  const asset = manifest.assets.find((entry) => entry.kind === "anchored");
  if (!asset?.anchor) throw new Error("Corredor Terminal: el manifiesto no declara la plataforma.");
  const buffer = await (await fetchOk(baseUrl + asset.glbPath, signal)).arrayBuffer();
  inspectGlb(buffer);
  const manager = new LoadingManager();
  manager.setURLModifier((url) => {
    if (!url.startsWith("data:") && !url.startsWith("blob:")) throw new Error("El modelo contiene recursos externos.");
    return url;
  });
  const gltf = await new GLTFLoader(manager).parseAsync(buffer, "");
  try {
    return { object: optimizeEnvironmentAsset(gltf.scene), anchor: asset.anchor };
  } finally {
    disposeBuildingModel(gltf.scene);
  }
}

const busetaPlacements = (): UrbanElementPlacement[] =>
  parkedBusetas().map((bus) => ({
    id: bus.id, glbPath: BUSETA_GLB, worldPosition: bus.position, rotationDeg: bus.rotationDeg, scale: 1, localLiftM: 0.02,
  }));

/**
 * Terminal de Transportes surroundings that are not editable buildings: the apron model and the parked
 * busetas of the vehicle library, instanced. The building itself and the Megabus station are zone landmarks.
 */
export function CorredorTerminalSectorLayer() {
  const datasetId = useProjectStore((s) => s.project.metadata.datasetId);
  const groundAt = useWorldStore((s) => s.groundAt);
  const active = datasetId === "pereira-ampliada";
  const [apron, setApron] = useState<Apron | null>(null);
  const [buseta, setBuseta] = useState<Group | null>(null);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    let loaded: Group | null = null;
    void loadApron(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return disposeOptimizedAsset(result.object);
        loaded = result.object;
        setApron(result);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn("Corredor Terminal: plataforma no disponible.", error);
      });
    loadVehicleTemplate("buseta-urbana")
      .then((template) => {
        if (!controller.signal.aborted) setBuseta(template);
      })
      .catch((error: unknown) => console.warn("Corredor Terminal: busetas no disponibles.", error));
    return () => {
      controller.abort();
      if (loaded) disposeOptimizedAsset(loaded);
      setApron(null);
      setBuseta(null);
    };
  }, [active]);

  const busetas = useMemo(
    () => (buseta ? new InstancedUrbanElementSet(busetaPlacements(), new Map([[BUSETA_GLB, buseta]]), groundAt, "corredor-terminal-busetas") : null),
    [buseta, groundAt]
  );
  useEffect(() => () => busetas?.dispose(), [busetas]);

  const sun = useRef<DirectionalLight | null>(null);
  const refresh = (camera: Camera, scene: Scene, gl: WebGLRenderer) => {
    if (!busetas) return;
    if (!sun.current?.parent) sun.current = (scene.getObjectByName("sun") as DirectionalLight | undefined) ?? null;
    busetas.update(camera, sun.current, Boolean(sun.current?.castShadow && gl.shadowMap.enabled));
  };
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => refresh(camera, scene, gl));
  useFrame((state) => refresh(state.camera, state.scene, state.gl));

  if (!active) return null;
  return (
    <group name="corredor-terminal-sector">
      {apron && (
        <group name="corredor-terminal-apron" position={[apron.anchor.x, apron.anchor.y, apron.anchor.z]}>
          <primitive object={apron.object} dispose={null} />
        </group>
      )}
      {busetas && <primitive object={busetas.group} dispose={null} />}
    </group>
  );
}
