import React, { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import { DataTexture, DataUtils, EquirectangularReflectionMapping, PMREMGenerator, RGBAFormat, Texture } from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

const SKY_URL = `${import.meta.env.BASE_URL}textures/sky_1k.hdr`;

/**
 * Share of the sky HDRI used as image-based lighting. The HDRI already contains a bright sun; at
 * full strength its ambient light fills every shadow of the scene's own sun.
 */
export const ENVIRONMENT_LIGHT_SCALE = 0.25;

/** Copy of a half-float RGBA image with its colour scaled; alpha is kept. */
export function scaleHalfFloatImage(source: Uint16Array, scale: number): Uint16Array {
  const out = new Uint16Array(source.length);
  for (let i = 0; i < source.length; i++) {
    out[i] = i % 4 === 3 ? source[i] : DataUtils.toHalfFloat(DataUtils.fromHalfFloat(source[i]) * scale);
  }
  return out;
}

/**
 * CC0 sky HDRI (public/textures/LICENSES.md): image-based lighting and reflections for the PBR
 * materials, and the visible sky when `background` is set. Until it loads, and when it fails, the
 * flat horizon colour stays, so the scene never waits on it.
 */
export const SceneEnvironment: React.FC<{ background: boolean; fallbackColor: string }> = ({
  background,
  fallbackColor,
}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const [sky, setSky] = useState<{ hdr: DataTexture; env: Texture } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const pmrem = new PMREMGenerator(gl);
    let loaded: { hdr: DataTexture; env: Texture } | null = null;
    new RGBELoader().load(
      SKY_URL,
      (hdr) => {
        if (cancelled) {
          hdr.dispose();
          return;
        }
        hdr.mapping = EquirectangularReflectionMapping;
        // RGBELoader returns half-float RGBA data by default.
        const { data, width, height } = hdr.image as unknown as { data: Uint16Array; width: number; height: number };
        const dim = new DataTexture(scaleHalfFloatImage(data, ENVIRONMENT_LIGHT_SCALE), width, height, RGBAFormat, hdr.type);
        dim.mapping = EquirectangularReflectionMapping;
        dim.colorSpace = hdr.colorSpace;
        dim.needsUpdate = true;
        const env = pmrem.fromEquirectangular(dim).texture;
        dim.dispose();
        loaded = { hdr, env };
        setSky(loaded);
      },
      undefined,
      () => {
        if (!cancelled) console.warn("Cielo HDRI no disponible: se conserva el color del horizonte.");
      }
    );
    return () => {
      cancelled = true;
      pmrem.dispose();
      if (loaded) {
        loaded.hdr.dispose();
        loaded.env.dispose();
      }
      setSky(null);
    };
  }, [gl]);

  useEffect(() => {
    if (!sky) return;
    scene.environment = sky.env;
    return () => {
      if (scene.environment === sky.env) scene.environment = null;
    };
  }, [scene, sky]);

  if (sky && background) return <primitive attach="background" object={sky.hdr} />;
  return <color attach="background" args={[fallbackColor]} />;
};
