interface ShaderSource {
  vertexShader: string;
  fragmentShader: string;
}

export function stylePlazaFacades(shader: ShaderSource): void {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 facadeUv;\nvarying vec2 vFacadeUv;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFacadeUv = facadeUv;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vFacadeUv;")
    .replace("#include <color_fragment>", `#include <color_fragment>
      if (vFacadeUv.y >= 0.0 && vFacadeUv.x >= 0.0) {
        vec2 bay = fract(vFacadeUv);
        vec2 a = max(fwidth(vFacadeUv), vec2(0.001));
        float reveal = smoothstep(0.12-a.x, 0.12+a.x, bay.x)
          * (1.0-smoothstep(0.88-a.x, 0.88+a.x, bay.x))
          * smoothstep(0.17-a.y, 0.17+a.y, bay.y)
          * (1.0-smoothstep(0.84-a.y, 0.84+a.y, bay.y));
        float pane = smoothstep(0.19-a.x, 0.19+a.x, bay.x)
          * (1.0-smoothstep(0.81-a.x, 0.81+a.x, bay.x))
          * smoothstep(0.24-a.y, 0.24+a.y, bay.y)
          * (1.0-smoothstep(0.76-a.y, 0.76+a.y, bay.y));
        float frame = 1.0-smoothstep(0.015, 0.025 + a.x, abs(bay.x-0.5));
        float transom = 1.0-smoothstep(0.010, 0.025 + a.y, abs(bay.y-0.59));
        float variation = fract(floor(vFacadeUv.x) * 0.382 + floor(vFacadeUv.y) * 0.72);
        vec3 glass = mix(vec3(0.035, 0.068, 0.080), vec3(0.24, 0.37, 0.44), bay.y*bay.y);
        glass = mix(glass, vec3(0.29, 0.18, 0.085), step(0.86, variation) * 0.63);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.34, 0.30, 0.25), reveal);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, pane * (1.0-max(frame, transom)));
        float sill = (1.0-smoothstep(0.015, 0.024+a.y, abs(bay.y-0.155))) * step(0.08, bay.x) * step(bay.x, 0.92);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.51, 0.45, 0.34), sill * 0.7);
        float shop = (1.0-smoothstep(0.84, 0.89, vFacadeUv.y))
          * step(0.075, bay.x) * step(bay.x, 0.925) * step(0.055, bay.y);
        vec3 storefront = mix(vec3(0.034, 0.052, 0.049), vec3(0.20, 0.28, 0.29), bay.y);
        storefront = mix(storefront, vec3(0.43, 0.26, 0.12), step(0.7, variation) * (1.0-bay.y) * 0.46);
        diffuseColor.rgb = mix(diffuseColor.rgb, storefront, shop * (1.0-frame));
        float brick = (1.0-smoothstep(0.03, 0.1+fwidth(vFacadeUv.y*12.0), abs(fract(vFacadeUv.y*12.0)-0.5)));
        diffuseColor.rgb *= 1.0 - 0.07*brick*(1.0-max(reveal, shop));
      }
    `)
    .replace("#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.065, 0.052, 0.040);");
}

export function stylePlazaPaving(shader: ShaderSource): void {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float pavingStyle;\nvarying float vPavingStyle;\nvarying vec2 vPavingPoint;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPavingStyle = pavingStyle;\nvPavingPoint = position.xz;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying float vPavingStyle;\nvarying vec2 vPavingPoint;")
    .replace("#include <color_fragment>", `#include <color_fragment>
      // Once the joints are subpixel, use the average surface colour.
      if (vViewPosition.z > 240.0) {
        diffuseColor.rgb = mix(vec3(0.56, 0.49, 0.40), vec3(0.35, 0.32, 0.28), step(0.5, vPavingStyle));
      } else {
      vec2 p = mat2(0.9925, 0.1219, -0.1219, 0.9925) * vPavingPoint;
      vec2 tile = p / mix(vec2(1.36, 0.88), vec2(0.78, 0.52), step(0.5, vPavingStyle));
      tile.x += 0.5 * mod(floor(tile.y), 2.0);
      vec2 joint = abs(fract(tile) - 0.5);
      vec2 aa = clamp(fwidth(tile), vec2(0.003), vec2(0.1));
      float seam = max(smoothstep(0.47-aa.x, 0.49+aa.x, joint.x), smoothstep(0.46-aa.y, 0.49+aa.y, joint.y));
      float variation = fract(dot(floor(tile), vec2(0.7549, 0.5698)));
      vec3 limestone = mix(vec3(0.46, 0.405, 0.33), vec3(0.67, 0.607, 0.49), variation);
      float band = 1.0-smoothstep(0.32, 0.45, abs(mod(p.x+9.0, 18.0)-9.0));
      band = max(band, 1.0-smoothstep(0.32, 0.45, abs(mod(p.y+9.0, 18.0)-9.0)));
      vec3 stone = mix(limestone, limestone * vec3(0.56, 0.52, 0.47), band * 0.56);
      stone = mix(stone, vec3(0.32, 0.30, 0.27) * (0.86 + 0.25*variation), step(0.5, vPavingStyle));
      stone = mix(stone, vec3(0.62, 0.57, 0.48), step(1.5, vPavingStyle));
      diffuseColor.rgb = mix(stone, stone * 0.48, seam * (1.0-step(1.5, vPavingStyle)) * 0.8);
      }
    `)
    .replace("#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.052, 0.044, 0.034);");
}
