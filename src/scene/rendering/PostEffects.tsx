import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DepthTexture, HalfFloatType, UnsignedIntType, WebGLRenderTarget } from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";

/**
 * Ground-truth ambient occlusion: contact darkening where walls meet the ground, under eaves,
 * inside window reveals and around furniture. The AO pass reads the depth of the main render and
 * rebuilds normals from it, so the scene is drawn only once per frame.
 *
 * Edges are smoothed with FXAA by default. Measured on a Radeon 760M at 1920×1080, AO reading a
 * multisampled depth target cost about 40 ms a frame, against about 7 ms without multisampling;
 * `msaa` (URL `?msaa=1`) restores 4x MSAA instead of FXAA.
 */
export const PostEffects: React.FC<{ msaa?: boolean }> = ({ msaa = false }) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const { composer, render, ao, output, fxaa } = useMemo(() => {
    const { camera } = get();
    const makeTarget = () => {
      const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: msaa ? 4 : 0 });
      target.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
      return target;
    };
    const composer = new EffectComposer(gl, makeTarget());
    composer.renderTarget2.dispose();
    composer.renderTarget2 = makeTarget();
    composer.readBuffer = composer.renderTarget1;
    composer.writeBuffer = composer.renderTarget2;
    const render = new RenderPass(scene, camera);
    composer.addPass(render);
    const ao = new GTAOPass(scene, camera, 1, 1);
    ao.output = GTAOPass.OUTPUT.Default;
    ao.blendIntensity = 1;
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
    // Normals reconstructed from depth (NORMAL_VECTOR_TYPE 0) instead of a second scene render.
    // setGBuffer must run after construction: in r160 it reads the pass's own normal target.
    ao.setGBuffer(composer.renderTarget1.depthTexture ?? undefined, undefined);
    ao.gtaoMaterial.needsUpdate = true;
    ao.pdMaterial.needsUpdate = true;
    composer.addPass(ao);
    const output = new OutputPass();
    composer.addPass(output);
    // FXAA works on the tone-mapped image, so it runs after OutputPass.
    const fxaa = msaa ? null : new ShaderPass(FXAAShader);
    if (fxaa) composer.addPass(fxaa);
    return { composer, render, ao, output, fxaa };
  }, [gl, scene, get, msaa]);

  useLayoutEffect(() => {
    composer.setPixelRatio(dpr);
    composer.setSize(size.width, size.height);
    fxaa?.material.uniforms.resolution.value.set(1 / (size.width * dpr), 1 / (size.height * dpr));
  }, [composer, fxaa, dpr, size]);
  useEffect(() => () => {
    // Fullscreen geometry is shared by Three's passes. These passes own only their materials.
    fxaa?.material.dispose();
    output.material.dispose();
    // Three r160's GTAOPass.dispose leaves these two owned materials behind.
    ao.gtaoMaterial.dispose();
    ao.blendMaterial.dispose();
    ao.dispose();
    composer.dispose();
  }, [composer, ao, output, fxaa]);

  useFrame(({ camera }) => {
    // View changes keep the same render targets and pass materials.
    render.camera = camera;
    ao.camera = camera;
    // The main render goes to whichever buffer is the read buffer this frame.
    const depth = composer.readBuffer.depthTexture;
    ao.gtaoMaterial.uniforms.tDepth.value = depth;
    ao.pdMaterial.uniforms.tDepth.value = depth;
    composer.render();
  }, 1);

  return null;
};
