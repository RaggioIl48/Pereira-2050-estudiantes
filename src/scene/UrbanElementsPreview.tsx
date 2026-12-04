import React, { useEffect, useState } from "react";
import type { Group } from "three";
import { URBAN_ELEMENTS_PREVIEW } from "../domain/world/places";
import { useWorldStore } from "../state/worldStore";
import { disposeBuildingModel, loadBundledBuildingModel } from "./modelLoader";

interface UrbanElement {
  id: string;
  glbPath: string;
}

/** Displays the delivered catalog at its authored scale on the test stand. */
export const UrbanElementsPreview: React.FC = () => {
  const { x, z } = URBAN_ELEMENTS_PREVIEW;
  const groundAt = useWorldStore((s) => s.groundAt);
  const [models, setModels] = useState<Group[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const baseUrl = import.meta.env.BASE_URL;
    let loaded: Group[] = [];

    async function load() {
      const response = await fetch(baseUrl + "models/urban-elements/catalog.json", { signal });
      if (!response.ok) throw new Error("No se pudo cargar el catálogo de elementos urbanos.");
      const { elements } = (await response.json()) as { elements: UrbanElement[] };
      const results = await Promise.allSettled(elements.map(async ({ id, glbPath }, index) => {
        const { object } = await loadBundledBuildingModel(baseUrl + glbPath, signal);
        object.name = id;
        object.scale.setScalar(1);
        object.position.set((index % 6 - 2.5) * 7.5, 0, (1.5 - Math.floor(index / 6)) * 5.5);
        object.traverse((child) => {
          child.raycast = () => undefined;
        });
        return object;
      }));
      loaded = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      if (signal.aborted) {
        loaded.forEach(disposeBuildingModel);
        return;
      }
      setModels(loaded);
      if (loaded.length < elements.length) console.warn("Algunos elementos urbanos no están disponibles.");
    }

    void load().catch((error: unknown) => {
      if (!signal.aborted) console.warn("Elementos urbanos no disponibles.", error);
    });
    return () => {
      controller.abort();
      loaded.forEach(disposeBuildingModel);
    };
  }, []);

  return (
    <group name="urban-elements-preview" position={[x, groundAt(x, z) + 0.15, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => undefined}>
        <planeGeometry args={[46, 25]} />
        <meshLambertMaterial color="#636a72" />
      </mesh>
      {models.map((model) => <primitive key={model.name} object={model} />)}
    </group>
  );
};
