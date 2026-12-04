import { DataUtils, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { QUALITY_SETTINGS, readQualitySettings, readRenderQuality } from "../../../src/scene/rendering/renderQuality";
import { scaleHalfFloatImage } from "../../../src/scene/rendering/SceneEnvironment";
import { planarUvs } from "../../../src/scene/RoadsLayer";
import { shadowHalfExtent, snapToTexel, SUN_DIRECTION } from "../../../src/scene/rendering/SunLight";
import { isTexturedMaterial, parseMaterialName, surfaceMaterial } from "../../../src/scene/materials/surfaceMaterials";

describe("render quality", () => {
  it("defaults to the full lighting and keeps a light preset", () => {
    expect(readRenderQuality("")).toBe("high");
    expect(readRenderQuality("?quality=low")).toBe("low");
    expect(readRenderQuality("?quality=anything")).toBe("high");
    expect(QUALITY_SETTINGS.high).toMatchObject({ shadows: true, ambientOcclusion: true, skyBackground: true });
    expect(QUALITY_SETTINGS.low).toMatchObject({ shadows: false, ambientOcclusion: false, skyBackground: false });
  });

  it("keeps the materials and lighting of high quality in the balanced profile and starts at DPR 1.25 or below", () => {
    expect(readRenderQuality("?quality=balanced")).toBe("balanced");
    expect(readQualitySettings("?quality=balanced")).toEqual({ ...QUALITY_SETTINGS.high, maxDpr: 1.25 });
    expect(readQualitySettings("?quality=balanced&adaptive=1").adaptiveDpr).toBe(true);
    expect(readQualitySettings("?adaptive=1").adaptiveDpr).toBe(false);
    expect(readQualitySettings("?quality=performance")).toEqual(QUALITY_SETTINGS.low);
    expect(QUALITY_SETTINGS.low.maxDpr).toBe(1);
  });
});

describe("quality switches", () => {
  it("applies ?<switch>=0|1 overrides on top of the preset and ignores other values", () => {
    expect(readQualitySettings("")).toEqual(QUALITY_SETTINGS.high);
    expect(readQualitySettings("?ao=0&shadows=0")).toMatchObject({ ambientOcclusion: false, shadows: false, detailedFacades: true });
    expect(readQualitySettings("?quality=low&props=1")).toMatchObject({ streetLife: true, detailedFacades: false });
    expect(readQualitySettings("?msaa=1").msaa).toBe(true);
    expect(readQualitySettings("?ao=no").ambientOcclusion).toBe(true);
  });

  it("smooths edges with FXAA by default, since AO over a multisampled target is far slower", () => {
    expect(QUALITY_SETTINGS.high.msaa).toBe(false);
  });
});

describe("sun shadows", () => {
  it("lights from the east, above the horizon, so the Cathedral front on the plaza is lit", () => {
    expect(SUN_DIRECTION.x).toBeGreaterThan(0.5);
    expect(SUN_DIRECTION.y).toBeGreaterThan(0.5);
    expect(SUN_DIRECTION.length()).toBeCloseTo(1, 6);
  });

  it("keeps the shadow box tight near the camera and bounded far away", () => {
    expect(shadowHalfExtent(1)).toBe(45);
    expect(shadowHalfExtent(100)).toBeCloseTo(115);
    expect(shadowHalfExtent(10000)).toBe(240);
  });

  it("snaps the shadow focus to whole texels", () => {
    const texel = (100 * 2) / 2048;
    const snapped = snapToTexel(12.3456, 100, 2048);
    expect(Math.abs(snapped / texel - Math.round(snapped / texel))).toBeLessThan(1e-9);
    expect(Math.abs(snapped - 12.3456)).toBeLessThanOrEqual(texel / 2);
  });
});

describe("road asphalt", () => {
  it("maps world x and -z to texture coordinates in metres", () => {
    expect(Array.from(planarUvs(new Float32Array([1, 5, 2, -3, 0, 4.5])))).toEqual([1, -2, -3, -4.5]);
  });
});

describe("environment light", () => {
  it("scales colour channels of a half-float image and keeps alpha", () => {
    const h = (v: number) => DataUtils.toHalfFloat(v);
    const scaled = scaleHalfFloatImage(new Uint16Array([h(4), h(2), h(1), h(1)]), 0.25);
    expect(Array.from(scaled, (v) => DataUtils.fromHalfFloat(v))).toEqual([1, 0.5, 0.25, 1]);
  });
});

describe("surface materials", () => {
  it("parses Kind_RRGGBB names and falls back on a neutral tint", () => {
    const { kind, tint } = parseMaterialName("Brick_b5553c");
    expect(kind).toBe("Brick");
    expect(tint.getHexString()).toBe("b5553c");
    expect(parseMaterialName("Paint").tint.getHexString()).toBe("cccccc");
  });

  it("gives textured kinds the CC0 PBR maps, tiled in metres, sharing ARM for AO, roughness and metalness", () => {
    const brick = surfaceMaterial("Brick_b5553c");
    expect(brick).toBeInstanceOf(MeshStandardMaterial);
    expect(isTexturedMaterial("Brick_b5553c")).toBe(true);
    expect(brick.map?.repeat.x).toBeCloseTo(1 / 2.4);
    expect(brick.normalMap).not.toBeNull();
    expect(brick.aoMap).toBe(brick.roughnessMap);
    expect(brick.roughnessMap).toBe(brick.metalnessMap);
    expect(brick.aoMap?.source).toBe(surfaceMaterial("Brick_9c4733").aoMap?.source);
  });

  it("reuses one material per name and gives untextured kinds their finish", () => {
    expect(surfaceMaterial("Glass_26333d")).toBe(surfaceMaterial("Glass_26333d"));
    const glass = surfaceMaterial("Glass_26333d");
    expect(glass.map).toBeNull();
    expect(glass.roughness).toBeLessThan(0.2);
    expect(surfaceMaterial("Emissive_fff1c9").emissiveIntensity).toBeGreaterThan(1);
    expect(surfaceMaterial("GlassRail_9db3ba").transparent).toBe(true);
  });
});
