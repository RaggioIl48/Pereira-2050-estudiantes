import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DirectionalLight, Float32BufferAttribute, Group, PlaneGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GroundFn } from "../domain/terrain";
import { PARQUE_PINARES_PROMENADES } from "../domain/world/pinaresAlamosSector";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { InstancedUrbanElementSet, type UrbanElementPlacement } from "./laRebecaInstancing";
import { stylePlazaPaving } from "./geometry/plazaBolivar/plazaMaterials";
import { loadElementTemplate, loadUrbanElementCatalog } from "./props/urbanElements";

interface PinaresAlamosManifest {
  reusedUrbanElements: UrbanElementPlacement[];
}

const baseUrl = import.meta.env.BASE_URL;

export function buildPinaresPromenadeGeometry(groundAt: GroundFn) {
  const parts = PARQUE_PINARES_PROMENADES.map(([nearWest, nearEast, farEast, farWest]) => {
    const quad = new PlaneGeometry(1, 1, 12, 12);
    const pos = quad.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5;
      const v = 0.5 - pos.getY(i);
      const x = nearWest.x + (nearEast.x - nearWest.x) * u;
      const nearZ = nearWest.z + (nearEast.z - nearWest.z) * u;
      const farZ = farWest.z + (farEast.z - farWest.z) * u;
      const z = nearZ + (farZ - nearZ) * v;
      pos.setXYZ(i, x, groundAt(x, z) + 0.07, z);
    }
    quad.setAttribute("pavingStyle", new Float32BufferAttribute(new Float32Array(pos.count), 1));
    quad.computeVertexNormals();
    return quad;
  });
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Curated Parque Pinares walkways (1 merged draw call) and instanced Guayacán trees,
 * streetscape lighting, and planters across Pinares Norte, Conector Álamos–Pinares, and Álamos.
 */
export function PinaresAlamosLayer() {
  const inPereira = useProjectStore((s) => s.project.metadata.datasetId === "pereira-ampliada");
  const groundAt = useWorldStore((s) => s.groundAt);
  const [manifest, setManifest] = useState<PinaresAlamosManifest>();
  const [templates, setTemplates] = useState<ReadonlyMap<string, Group>>(new Map());

  const paving = useMemo(
    () => (inPereira ? buildPinaresPromenadeGeometry(groundAt) : null),
    [groundAt, inPereira]
  );
  useEffect(() => () => paving?.dispose(), [paving]);

  useEffect(() => {
    if (!inPereira) {
      setManifest(undefined);
      setTemplates(new Map());
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      const response = await fetch(baseUrl + "models/zones/pinares-alamos/manifest.json", { signal });
      if (!response.ok) throw new Error("No se pudo cargar el manifiesto de Pinares–Álamos.");
      const data = (await response.json()) as PinaresAlamosManifest;
      if (signal.aborted) return;
      setManifest(data);

      const catalog = await loadUrbanElementCatalog();
      const byPath = new Map(catalog.map(({ id, glbPath }) => [glbPath, id]));
      const paths = [...new Set(data.reusedUrbanElements.map(({ glbPath }) => glbPath))];
      const entries = await Promise.all(
        paths.map(async (path) => {
          const id = byPath.get(path);
          if (!id) throw new Error("Elemento urbano de Pinares–Álamos no disponible: " + path);
          const template = await loadElementTemplate(id);
          return [path, template] as const;
        })
      );
      if (!signal.aborted) setTemplates(new Map(entries));
    })().catch((error: unknown) => {
      if (!signal.aborted) console.warn("Capa visual de Pinares–Álamos incompleta.", error);
    });
    return () => controller.abort();
  }, [inPereira]);

  const urbanSet = useMemo(() => {
    if (!manifest) return null;
    const requiredPaths = [...new Set(manifest.reusedUrbanElements.map(({ glbPath }) => glbPath))];
    if (requiredPaths.some((path) => !templates.has(path))) return null;
    return new InstancedUrbanElementSet(
      manifest.reusedUrbanElements,
      templates,
      groundAt,
      "pinares-alamos-urban-elements"
    );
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

  if (!inPereira) return null;

  return (
    <group name="pinares-alamos-sector">
      {paving && (
        <mesh geometry={paving} name="parque-pinares-promenade" raycast={() => null} receiveShadow>
          <meshStandardMaterial onBeforeCompile={stylePlazaPaving} roughness={0.91} />
        </mesh>
      )}
      {urbanSet && <primitive object={urbanSet.group} dispose={null} />}
    </group>
  );
}
