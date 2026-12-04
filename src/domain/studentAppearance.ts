import type { Building, BuildingType } from "./types";
import { catalogSlots, FACADE_PALETTE, ROOF_PALETTE } from "./buildingAppearance";
import { isEmblematic } from "./world/emblematic";

// Plain-language layer of the building editor for students: names instead of library codes, and the
// two decisions (facade, roof) reduced to "what can I choose here". Every choice still ends in the same
// `setBuildingAppearance` command the advanced panel uses.

const KIND_NAMES: Record<string, string> = {
  Brick: "Ladrillo",
  Concrete: "Concreto",
  Plaster: "Pañete",
  Stone: "Piedra",
  RoofTile: "Teja",
  Metal: "Metal",
  Paint: "Pintura",
  Wood: "Madera",
  Glass: "Vidrio",
  Awning: "Toldo",
};

const TYPE_LABELS: Record<BuildingType, string> = {
  residencial: "Vivienda",
  comercial: "Edificio comercial",
  institucional: "Edificio institucional",
  religioso: "Edificio religioso",
  otro: "Edificio",
};

export const buildingKindLabel = (type: BuildingType): string => TYPE_LABELS[type] ?? "Edificio";

/** `#rrggbb` of a library material (`Kind_RRGGBB`), grey when the name carries no colour. */
export function swatchColor(material: string): string {
  const match = /_([0-9a-fA-F]{6})$/.exec(material);
  return match ? `#${match[1].toLowerCase()}` : "#999999";
}

function colourWord(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 0;
  if (d !== 0) {
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
  }
  if (s < 0.1) return l > 0.85 ? "blanco" : l > 0.62 ? "gris claro" : l > 0.3 ? "gris" : "gris oscuro";
  if (l > 0.82) return "crema";
  if (hue < 15 || hue >= 345) return l < 0.4 ? "rojo oscuro" : "rojizo";
  if (hue < 45) return l < 0.5 ? "marrón" : l > 0.7 ? "arena" : "terracota";
  if (hue < 70) return "amarillo";
  if (hue < 165) return "verde";
  if (hue < 200) return "turquesa";
  if (hue < 265) return "azul";
  return "morado";
}

/** "Ladrillo rojizo": the kind of a library material and its colour, in Spanish. */
export function friendlyMaterialName(material: string): string {
  const kind = KIND_NAMES[material.split("_")[0]] ?? "Material";
  return `${kind} ${colourWord(swatchColor(material))}`;
}

/** Names for a palette; two options that would read the same get a number so a student can tell them apart. */
export function labelPalette(materials: readonly string[]): Map<string, string> {
  const labels = new Map<string, string>();
  const seen = new Map<string, number>();
  for (const material of materials) {
    const base = friendlyMaterialName(material);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    labels.set(material, count === 1 ? base : `${base} ${count}`);
  }
  return labels;
}

export type Protection = "none" | "emblematic" | "imported";

/** Emblematic buildings and imported models keep their look and cannot be demolished by a student. */
export function protectionOf(building: Building): Protection {
  if (isEmblematic(building)) return "emblematic";
  if (building.modelId && !building.modelId.startsWith("catalog_")) return "imported";
  return "none";
}

/** One thing a student can recolour: where the choice is stored and which materials it offers. */
export interface AppearanceControl {
  /** "volume": the editable box (slot `facade` or `roof`); "model": a material of a catalog model. */
  target: "volume" | "model";
  slot: string;
  options: string[];
  /** The chosen material, or undefined while the automatic look is shown (volumes only). */
  active: string | undefined;
}

function modelControl(building: Building, slotName: RegExp): AppearanceControl | null {
  const slot = catalogSlots(building).find((s) => slotName.test(s.slot));
  if (!slot) return null;
  const options = [...new Set([slot.defaultMaterial, ...slot.allowedMaterials, slot.activeMaterial])];
  return { target: "model", slot: slot.defaultMaterial, options, active: slot.activeMaterial };
}

function volumeControl(building: Building, slot: "facade" | "roof", palette: readonly string[]): AppearanceControl {
  return { target: "volume", slot, options: [...palette], active: building.appearance?.materials?.[slot] };
}

export function facadeControl(building: Building): AppearanceControl | null {
  if (protectionOf(building) !== "none") return null;
  return building.modelId ? modelControl(building, /wall/) : volumeControl(building, "facade", FACADE_PALETTE);
}

/** The roof control exists only when the model has a roof of its own. */
export function roofControl(building: Building): AppearanceControl | null {
  if (protectionOf(building) !== "none") return null;
  return building.modelId ? modelControl(building, /^roof$/) : volumeControl(building, "roof", ROOF_PALETTE);
}
