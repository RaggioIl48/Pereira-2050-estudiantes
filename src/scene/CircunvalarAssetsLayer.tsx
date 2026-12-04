import { useEffect, useMemo, useState } from "react";
import type { Group } from "three";
import { degToRad } from "../domain/math";
import type { Vec2 } from "../domain/types";
import { LA_REBECA_PARK_AREA_ID } from "../domain/world/laRebecaSector";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { disposeBuildingModel, loadBundledBuildingModel } from "./modelLoader";
import { loadElementTemplate, loadUrbanElementCatalog } from "./props/urbanElements";

interface Placement {
  id: string;
  glbPath: string;
  worldPosition: Vec2;
  rotationDeg: number;
}

interface PublicSpace extends Placement {
  kind: "public_space";
  areaId: string;
  lowerTerraceM: number;
}

interface UrbanElement extends Placement {
  scale: number;
  localLiftM?: number;
}

interface CircunvalarManifest {
  landmarks: (PublicSpace | { kind: "building_landmark" })[];
  reusedUrbanElements: UrbanElement[];
}

const baseUrl = import.meta.env.BASE_URL;

function ParkModel({ park }: { park: PublicSpace }) {
  const groundAt = useWorldStore((s) => s.groundAt);
  const [model, setModel] = useState<Awaited<ReturnType<typeof loadBundledBuildingModel>>>();

  useEffect(() => {
    const controller = new AbortController();
    let object: Group | undefined;
    void loadBundledBuildingModel(baseUrl + park.glbPath, controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) {
          disposeBuildingModel(loaded.object);
          return;
        }
        object = loaded.object;
        setModel(loaded);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn("Se conserva el parque de base.", error);
      });
    return () => {
      controller.abort();
      if (object) disposeBuildingModel(object);
    };
  }, [park.glbPath]);

  if (!model) return null;
  const { x, z } = park.worldPosition;
  return (
    <group
      name={park.id}
      position={[x, groundAt(x, z) - park.lowerTerraceM + 0.05, z]}
      rotation={[0, degToRad(park.rotationDeg), 0]}
      scale={model.size.toArray()}
    >
      <primitive object={model.object} />
    </group>
  );
}

function CorridorElement({ placement, template }: { placement: UrbanElement; template: Group }) {
  const groundAt = useWorldStore((s) => s.groundAt);
  // The catalog clone keeps its authored materials, including embedded sign textures.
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

/** The delivered visual assets follow the reference geometry and do not enter project saves. */
export function CircunvalarAssetsLayer() {
  const datasetId = useProjectStore((s) => s.project.metadata.datasetId);
  const areas = useProjectStore((s) => s.project.areas);
  const [manifest, setManifest] = useState<CircunvalarManifest>();
  const [templates, setTemplates] = useState<ReadonlyMap<string, Group>>(new Map());

  useEffect(() => {
    if (datasetId !== "pereira-ampliada") return;
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      const response = await fetch(baseUrl + "models/zones/circunvalar/manifest.json", { signal });
      if (!response.ok) throw new Error("No se pudo cargar el manifiesto de Circunvalar.");
      const data = (await response.json()) as CircunvalarManifest;
      if (signal.aborted) return;
      setManifest(data);
      const catalog = await loadUrbanElementCatalog();
      const byPath = new Map(catalog.map(({ id, glbPath }) => [glbPath, id]));
      const paths = [...new Set(data.reusedUrbanElements.map(({ glbPath }) => glbPath))];
      await Promise.all(
        paths.map(async (path) => {
          const id = byPath.get(path);
          if (!id) throw new Error("Elemento urbano de Circunvalar no disponible: " + path);
          const template = await loadElementTemplate(id);
          if (!signal.aborted) setTemplates((current) => new Map(current).set(path, template));
        })
      );
    })().catch((error: unknown) => {
      if (!signal.aborted) console.warn("Identidad visual de Circunvalar incompleta.", error);
    });
    return () => controller.abort();
  }, [datasetId]);

  if (datasetId !== "pereira-ampliada" || !manifest) return null;
  return (
    <group name="circunvalar-identity">
      {manifest.landmarks.map((park) =>
        park.kind === "public_space" &&
        park.areaId !== LA_REBECA_PARK_AREA_ID &&
        areas.some(({ id }) => id === park.areaId) ? (
          <ParkModel key={park.id} park={park} />
        ) : null
      )}
      <group name="circunvalar-urban-elements">
        {manifest.reusedUrbanElements.map((placement) => {
          const template = templates.get(placement.glbPath);
          return template ? (
            <CorridorElement key={placement.id} placement={placement} template={template} />
          ) : null;
        })}
      </group>
    </group>
  );
}
