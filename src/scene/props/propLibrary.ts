import { BufferGeometry, LoadingManager, Mesh, Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { inspectGlb } from "../../persistence/modelAsset";

/** One drawable piece of a prop: geometry in the prop's frame and its `Kind_RRGGBB` material. */
export interface PropPart {
  geometry: BufferGeometry;
  material: string;
}

/** kind -> variant index -> parts. */
export type PropLibrary = Map<string, PropPart[][]>;

const PROPS_URL = `${import.meta.env.BASE_URL}models/props/street-props.glb`;
let pending: Promise<PropLibrary> | null = null;

/**
 * Nodes are exported as `prop:<kind>:<variant>`. GLTFLoader (r160) strips the reserved ":" from
 * `name` and keeps the original in `userData.name`, which is read first.
 */
export function parsePropName(name: string): { kind: string; variant: number } | null {
  const match = /^prop[:_](.+)[:_](\d+)$/.exec(name);
  return match ? { kind: match[1], variant: Number(match[2]) } : null;
}

export function collectProps(root: Object3D): PropLibrary {
  root.updateMatrixWorld(true);
  const library: PropLibrary = new Map();
  for (const node of root.children) {
    const original = typeof node.userData?.name === "string" ? node.userData.name : node.name;
    const id = parsePropName(original);
    if (!id) continue;
    const parts: PropPart[] = [];
    node.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const geometry = (child.geometry as BufferGeometry).clone().applyMatrix4(child.matrixWorld);
      const material = Array.isArray(child.material) ? child.material[0] : child.material;
      parts.push({ geometry, material: material?.name || "Paint_cccccc" });
    });
    const variants = library.get(id.kind) ?? [];
    variants[id.variant] = parts;
    library.set(id.kind, variants);
  }
  return library;
}

/** Loads the street prop library once (public/models/props/street-props.glb). */
export function loadPropLibrary(): Promise<PropLibrary> {
  if (!pending) {
    pending = (async () => {
      const response = await fetch(PROPS_URL);
      if (!response.ok) throw new Error(`No se pudo cargar la librería de objetos (${response.status}).`);
      const buffer = await response.arrayBuffer();
      inspectGlb(buffer);
      const manager = new LoadingManager();
      manager.setURLModifier((url) => {
        if (!url.startsWith("data:") && !url.startsWith("blob:")) throw new Error("La librería contiene recursos externos.");
        return url;
      });
      const gltf = await new GLTFLoader(manager).parseAsync(buffer, "");
      return collectProps(gltf.scene);
    })();
    pending.catch(() => {
      pending = null;
    });
  }
  return pending;
}
