/**
 * The default uses the full lighting of the visual port. Balanced keeps that lighting with a lower
 * resolution cap, and low uses the lighter look. Adaptive resolution is opt-in on balanced.
 * Single features can be switched off on top of a preset, e.g. `?ao=0&shadows=0`, to fit a
 * school machine or to profile.
 */
export type RenderQuality = "low" | "balanced" | "high";

export interface QualitySettings {
  maxDpr: number;
  adaptiveDpr: boolean;
  shadows: boolean;
  shadowMapSize: number;
  ambientOcclusion: boolean;
  skyBackground: boolean;
  /** Facades with depth around the plaza (facade kit) instead of the light extrusion. */
  detailedFacades: boolean;
  /** Blender props (trees, furniture, people, vehicles) instead of the light plaza furniture. */
  streetLife: boolean;
  /** 4x multisampling of the post-processing target; FXAA otherwise (much cheaper with AO). */
  msaa: boolean;
  /** Sidewalks and kerbs of the graded streets. Cheap geometry, so on in both presets. */
  streetSections: boolean;
  /** Ordinary streets on a level profile with embankments (SPRINT-2); off drapes them on the terrain. */
  levelledRoads: boolean;
  /** Catalog building LOD thresholds in screen pixels. */
  lodPixels: readonly [number, number];
}

const HIGH_QUALITY: QualitySettings = {
  maxDpr: 1.5, adaptiveDpr: false, shadows: true, shadowMapSize: 2048, ambientOcclusion: true,
  skyBackground: true, detailedFacades: true, streetLife: true, msaa: false, streetSections: true,
  levelledRoads: true, lodPixels: [40, 10],
};

export const QUALITY_SETTINGS: Record<RenderQuality, QualitySettings> = {
  low: { maxDpr: 1, adaptiveDpr: false, shadows: false, shadowMapSize: 1024, ambientOcclusion: false, skyBackground: false, detailedFacades: false, streetLife: false, msaa: false, streetSections: true, levelledRoads: true, lodPixels: [90, 24] },
  balanced: { ...HIGH_QUALITY, maxDpr: 1.25 },
  high: HIGH_QUALITY,
};

const SWITCHES: Record<string, keyof QualitySettings> = {
  shadows: "shadows",
  ao: "ambientOcclusion",
  sky: "skyBackground",
  facades: "detailedFacades",
  props: "streetLife",
  msaa: "msaa",
  sections: "streetSections",
  levelled: "levelledRoads",
};

const currentSearch = () => (typeof window === "undefined" ? "" : window.location.search);

export function readRenderQuality(search: string = currentSearch()): RenderQuality {
  const quality = new URLSearchParams(search).get("quality");
  if (quality === "low" || quality === "performance") return "low";
  return quality === "balanced" ? "balanced" : "high";
}

/** The preset from `?quality`, with `?<switch>=0|1` overrides applied. */
export function readQualitySettings(search: string = currentSearch()): QualitySettings {
  const params = new URLSearchParams(search);
  const quality = readRenderQuality(search);
  const settings: QualitySettings = { ...QUALITY_SETTINGS[quality], adaptiveDpr: quality === "balanced" && params.get("adaptive") === "1" };
  for (const [param, key] of Object.entries(SWITCHES)) {
    const value = params.get(param);
    if (value === "0" || value === "1") (settings[key] as boolean) = value === "1";
  }
  return settings;
}
