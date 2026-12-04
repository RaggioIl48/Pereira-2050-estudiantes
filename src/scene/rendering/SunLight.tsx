import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DirectionalLight, Object3D, Vector3 } from "three";
import { SHADOW_PROXY_LAYER } from "./shadowLayers";

/**
 * Morning sun from the east-north-east, about 40° high: it lights the Cathedral front on the plaza
 * and throws shadows sideways in the oblique overview instead of hiding them behind the buildings.
 */
export const SUN_DIRECTION = new Vector3(0.7, 0.64, -0.32).normalize();
const SUN_DISTANCE_M = 600;
const MIN_HALF_EXTENT_M = 45;
const MAX_HALF_EXTENT_M = 240;

const focus = new Vector3();
const forward = new Vector3();

/** Half-size of the shadow box: tight when walking, wide enough for the oblique overview. */
export function shadowHalfExtent(cameraDistance: number): number {
  return Math.min(MAX_HALF_EXTENT_M, Math.max(MIN_HALF_EXTENT_M, cameraDistance * 1.15));
}

/** Rounds the focus to whole shadow texels so that shadows do not shimmer while the camera moves. */
export function snapToTexel(value: number, halfExtent: number, mapSize: number): number {
  const texel = (halfExtent * 2) / mapSize;
  return Math.round(value / texel) * texel;
}

/**
 * The sun, with a shadow box that follows what the camera looks at (orbit target, or a point ahead
 * of the walker). One shadow map then covers the visible block in detail instead of the whole city.
 */
export const SunLight: React.FC<{ castShadow: boolean; mapSize: number }> = ({ castShadow, mapSize }) => {
  const light = useRef<DirectionalLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    scene.add(target);
    if (light.current) {
      light.current.target = target;
      // Shadow-only stand-ins (instanced catalog buildings) are drawn into the shadow map only.
      light.current.shadow.camera.layers.enable(SHADOW_PROXY_LAYER);
    }
    return () => {
      scene.remove(target);
    };
  }, [scene, target]);

  useFrame(({ camera, controls }) => {
    const sun = light.current;
    if (!sun) return;
    const orbitTarget = (controls as { target?: Vector3 } | null)?.target;
    if (orbitTarget) {
      focus.copy(orbitTarget);
    } else {
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
      focus.copy(camera.position).addScaledVector(forward.normalize(), 35);
      focus.y = camera.position.y - 1.65;
    }
    const half = shadowHalfExtent(camera.position.distanceTo(focus));
    focus.set(snapToTexel(focus.x, half, mapSize), focus.y, snapToTexel(focus.z, half, mapSize));
    target.position.copy(focus);
    target.updateMatrixWorld();
    sun.position.copy(focus).addScaledVector(SUN_DIRECTION, SUN_DISTANCE_M);
    const cam = sun.shadow.camera;
    if (cam.right !== half) {
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.updateProjectionMatrix();
    }
  });

  return (
    <directionalLight
      ref={light}
      name="sun"
      color="#fff1d6"
      intensity={2.6}
      castShadow={castShadow}
      shadow-mapSize={[mapSize, mapSize]}
      shadow-camera-near={50}
      shadow-camera-far={SUN_DISTANCE_M + 400}
      shadow-bias={-0.0004}
      shadow-normalBias={0.45}
    />
  );
};
