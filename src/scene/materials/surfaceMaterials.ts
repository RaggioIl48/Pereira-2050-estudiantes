import {
  Color,
  DoubleSide,
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
} from "three";

/**
 * PBR surfaces shared by the procedural facades, the Blender models and the props.
 *
 * Materials are named `Kind_RRGGBB` (the convention of the Blender pipeline in
 * `experiments/unity-catedral-urp/pipeline`). Textured kinds use CC0 Poly Haven sets from
 * `public/textures` (see its LICENSES.md); geometry carries UVs in metres, so `metres` is the
 * real-world size of one texture repeat. Poly Haven ARM maps already match Three's channel
 * layout: ambient occlusion in R, roughness in G, metalness in B.
 */
interface TextureSet {
  id: string;
  metres: number;
  /** 0 keeps the texture colour, 1 replaces it with the tint. */
  tintMix: number;
  /** Mean linear luminance of the surface (texture × colour): a stylised, bright palette. */
  albedo: number;
}

/** Mean linear luminance of each colour map in public/textures, measured from the files. */
export const TEXTURE_MEAN_LUMINANCE: Record<string, number> = {
  asphalt_02: 0.105,
  cobblestone_floor_08: 0.281,
  concrete_wall_008: 0.242,
  patterned_paving_02: 0.135,
  plastered_wall_04: 0.262,
  red_brick_03: 0.107,
  roof_tiles_14: 0.087,
};

const TEXTURED: Record<string, TextureSet> = {
  Brick: { id: "red_brick_03", metres: 2.4, tintMix: 0.45, albedo: 0.2 },
  Plaster: { id: "plastered_wall_04", metres: 3.0, tintMix: 1, albedo: 0.55 },
  Concrete: { id: "concrete_wall_008", metres: 3.2, tintMix: 1, albedo: 0.45 },
  Stone: { id: "concrete_wall_008", metres: 2.2, tintMix: 1, albedo: 0.55 },
  Curb: { id: "concrete_wall_008", metres: 2.0, tintMix: 1, albedo: 0.4 },
  Roof: { id: "concrete_wall_008", metres: 4.0, tintMix: 1, albedo: 0.3 },
  RoofTile: { id: "roof_tiles_14", metres: 2.6, tintMix: 0.5, albedo: 0.2 },
  Paving: { id: "patterned_paving_02", metres: 3.0, tintMix: 0.6, albedo: 0.35 },
  Sidewalk: { id: "cobblestone_floor_08", metres: 2.6, tintMix: 0.6, albedo: 0.38 },
  Cobble: { id: "cobblestone_floor_08", metres: 2.0, tintMix: 0.6, albedo: 0.3 },
  Asphalt: { id: "asphalt_02", metres: 5.0, tintMix: 0.35, albedo: 0.08 },
};

const luminance = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** Colour that brings a texture's mean to the target albedo, keeping the tint's hue. */
export function calibratedColour(set: TextureSet, tint: Color): Color {
  const colour = new Color(1, 1, 1).lerp(tint, set.tintMix);
  const mean = TEXTURE_MEAN_LUMINANCE[set.id] ?? 0.25;
  const scale = set.albedo / (mean * Math.max(0.02, luminance(colour)));
  return colour.multiplyScalar(Math.min(scale, 4.5 / Math.max(colour.r, colour.g, colour.b, 1e-3)));
}

interface Finish {
  roughness: number;
  metalness: number;
  emissive?: number;
  transparent?: number;
  doubleSided?: boolean;
}

const FINISH: Record<string, Finish> = {
  Glass: { roughness: 0.08, metalness: 0.35 },
  GlassLit: { roughness: 0.2, metalness: 0, emissive: 0.55 },
  GlassStained: { roughness: 0.15, metalness: 0.2, emissive: 0.25 },
  GlassRail: { roughness: 0.05, metalness: 0, transparent: 0.32, doubleSided: true },
  Wood: { roughness: 0.68, metalness: 0 },
  Metal: { roughness: 0.45, metalness: 0.85 },
  Bronze: { roughness: 0.4, metalness: 1 },
  CarPaint: { roughness: 0.15, metalness: 0.25 },
  Paint: { roughness: 0.6, metalness: 0 },
  Rubber: { roughness: 0.8, metalness: 0 },
  Marking: { roughness: 0.7, metalness: 0 },
  Emissive: { roughness: 0.4, metalness: 0, emissive: 2.6 },
  Leaf: { roughness: 0.88, metalness: 0 },
  Grass: { roughness: 0.88, metalness: 0 },
  Flower: { roughness: 0.88, metalness: 0 },
  Frond: { roughness: 0.85, metalness: 0, doubleSided: true },
  Awning: { roughness: 0.9, metalness: 0, doubleSided: true },
  Flag: { roughness: 0.9, metalness: 0, doubleSided: true },
  Bark: { roughness: 0.92, metalness: 0 },
  Cloth: { roughness: 0.92, metalness: 0 },
  Hair: { roughness: 0.92, metalness: 0 },
  Skin: { roughness: 0.7, metalness: 0 },
};

export const TEXTURE_SET_IDS = [...new Set(Object.values(TEXTURED).map((set) => set.id))];

const loader = new TextureLoader();
const baseTextures = new Map<string, Texture>();
const cache = new Map<string, MeshStandardMaterial>();

function baseTexture(id: string, map: "diff" | "normal" | "arm"): Texture {
  const key = `${id}/${map}`;
  let texture = baseTextures.get(key);
  if (!texture) {
    texture = loader.load(`${import.meta.env.BASE_URL}textures/${id}/${map}.jpg`);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.anisotropy = 8;
    if (map === "diff") texture.colorSpace = SRGBColorSpace;
    baseTextures.set(key, texture);
  }
  return texture;
}

/** A clone shares the image (and its GPU upload) but keeps its own repeat. */
function tiled(id: string, map: "diff" | "normal" | "arm", metres: number): Texture {
  const texture = baseTexture(id, map).clone();
  texture.repeat.set(1 / metres, 1 / metres);
  return texture;
}

export function parseMaterialName(name: string): { kind: string; tint: Color } {
  const parts = name.split("_");
  const kind = parts[0] ?? "";
  const hex = parts.length > 1 ? parts[parts.length - 1] : "";
  const tint = /^[0-9a-fA-F]{6}$/.test(hex) ? new Color(`#${hex}`) : new Color("#cccccc");
  return { kind, tint };
}

/** Shared, cached material for a `Kind_RRGGBB` name. Never dispose the result. */
export function surfaceMaterial(name: string): MeshStandardMaterial {
  const cached = cache.get(name);
  if (cached) return cached;
  const { kind, tint } = parseMaterialName(name);
  const material = new MeshStandardMaterial({ name });
  // Shared by many meshes: model disposal must leave it alone (see modelLoader.disposeBuildingModel).
  material.userData.shared = true;
  const set = TEXTURED[kind];
  if (set) {
    material.color.copy(calibratedColour(set, tint));
    material.map = tiled(set.id, "diff", set.metres);
    material.normalMap = tiled(set.id, "normal", set.metres);
    const arm = tiled(set.id, "arm", set.metres);
    material.aoMap = arm;
    material.roughnessMap = arm;
    material.metalnessMap = arm;
    material.roughness = kind === "Asphalt" ? 0.95 : 1;
    material.metalness = 1;
  } else {
    const finish = FINISH[kind] ?? { roughness: 0.75, metalness: 0 };
    material.color.copy(tint);
    material.roughness = finish.roughness;
    material.metalness = finish.metalness;
    if (finish.emissive) {
      material.emissive.copy(tint);
      material.emissiveIntensity = finish.emissive;
    }
    if (finish.transparent !== undefined) {
      material.transparent = true;
      material.opacity = finish.transparent;
      material.depthWrite = false;
    }
    if (finish.doubleSided) material.side = DoubleSide;
  }
  cache.set(name, material);
  return material;
}

/**
 * Gives a loaded model the library surfaces (by material name) and real shadows. The model's own
 * materials are disposed; the library ones are shared.
 */
export function applySurfaceMaterials(root: Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const replace = (material: Material) => {
      const shared = surfaceMaterial(material.name || "Paint_cccccc");
      if (shared !== material) material.dispose();
      return shared;
    };
    child.material = Array.isArray(child.material) ? child.material.map(replace) : replace(child.material);
    child.castShadow = true;
    child.receiveShadow = true;
  });
}

/**
 * Batching. Merged geometry carries each surface's colour in vertex colours, so all surfaces of one
 * kind (every plaster tint, every car paint) share a single material and draw call. Kinds whose
 * colour lives in emission or opacity keep one material per name.
 */
const PER_NAME_KINDS = new Set(["GlassLit", "GlassStained", "GlassRail", "Emissive"]);
const WHITE = new Color(1, 1, 1);
const groupCache = new Map<string, MeshStandardMaterial>();

export function materialGroupKey(name: string): string {
  const { kind } = parseMaterialName(name);
  return !kind || PER_NAME_KINDS.has(kind) ? name : kind;
}

/** Linear vertex colour that reproduces `surfaceMaterial(name).color` on its group material. */
export function vertexColour(name: string): Color {
  const { kind } = parseMaterialName(name);
  if (PER_NAME_KINDS.has(kind)) return WHITE;
  return surfaceMaterial(name).color;
}

/** Shared material for a group key from `materialGroupKey`; colour comes from vertex colours. */
export function groupMaterial(key: string): MeshStandardMaterial {
  const cached = groupCache.get(key);
  if (cached) return cached;
  const named = key.includes("_");
  const source = surfaceMaterial(named ? key : `${key}_ffffff`);
  const material = source.clone();
  material.name = `group:${key}`;
  material.vertexColors = true;
  if (!named) material.color.set(1, 1, 1);
  material.userData.shared = true;
  groupCache.set(key, material);
  return material;
}

export function isTexturedMaterial(name: string): boolean {
  return parseMaterialName(name).kind in TEXTURED;
}
