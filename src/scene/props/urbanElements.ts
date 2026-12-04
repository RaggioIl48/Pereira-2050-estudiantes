import type { Group } from "three";
import { loadBundledBuildingModel } from "../modelLoader";

/** One element of the urban-elements library (public/models/urban-elements/catalog.json). */
export interface UrbanElementInfo {
  id: string;
  displayName: string;
  category: string;
  glbPath: string;
  dimensionsM: { width: number; height: number; depth: number };
  /** Library materials the model uses (`Kind_RRGGBB`); their colours preview the element. */
  materials?: string[];
}

const BASE_URL = import.meta.env.BASE_URL;
let catalogPromise: Promise<UrbanElementInfo[]> | null = null;
const templates = new Map<string, Promise<Group>>();

/** Loads the library catalog once. The same catalog feeds the test stand and the tree planter. */
export function loadUrbanElementCatalog(): Promise<UrbanElementInfo[]> {
  if (!catalogPromise) {
    catalogPromise = (async () => {
      const response = await fetch(BASE_URL + "models/urban-elements/catalog.json");
      if (!response.ok) throw new Error("No se pudo cargar el catálogo de elementos urbanos.");
      const { elements } = (await response.json()) as { elements: UrbanElementInfo[] };
      return elements;
    })();
    catalogPromise.catch(() => {
      catalogPromise = null;
    });
  }
  return catalogPromise;
}

/** Trees of the library: the species of Pereira and the street tree with its tree pit. */
export async function loadTreeCatalog(): Promise<UrbanElementInfo[]> {
  return (await loadUrbanElementCatalog()).filter((element) => element.category === "arboles");
}

/**
 * The model of an element at its authored size, standing on the ground at its own origin. Loaded once and
 * shared: callers clone it, so geometry and materials are never copied and never disposed by a caller.
 */
export function loadElementTemplate(id: string): Promise<Group> {
  let template = templates.get(id);
  if (!template) {
    template = (async () => {
      const element = (await loadUrbanElementCatalog()).find((e) => e.id === id);
      if (!element) throw new Error(`Elemento urbano desconocido: ${id}`);
      const { object } = await loadBundledBuildingModel(BASE_URL + element.glbPath, new AbortController().signal);
      // The loader normalises a model to a unit box; the library models are authored in metres.
      object.scale.setScalar(1);
      return object;
    })();
    templates.set(id, template);
    template.catch(() => templates.delete(id));
  }
  return template;
}
