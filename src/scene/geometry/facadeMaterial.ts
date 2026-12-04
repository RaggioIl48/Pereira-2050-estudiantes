/** Paint detail in the existing city material: no extra meshes, textures or draw calls per window. */
export function styleFacades(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nattribute vec2 facadeUv;\nvarying vec2 vFacadeUv;"
    )
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFacadeUv = facadeUv;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vFacadeUv;")
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      if (vFacadeUv.y >= 0.0 && vFacadeUv.x >= 0.0) {
        vec2 bay = fract(vFacadeUv);
        float colHash = fract(floor(vFacadeUv.x) * 0.382 + diffuseColor.r * 4.0);

        // Per-building wall palette enrichment (warm brick, colonial ochre, urban plaster)
        vec3 archTint = diffuseColor.r > diffuseColor.b + 0.12
          ? vec3(0.92, 0.72, 0.56)
          : vec3(0.94, 0.90, 0.84);
        diffuseColor.rgb *= archTint;

        float windowMask = step(0.18, bay.x) * step(bay.x, 0.80)
          * step(0.28, bay.y) * step(bay.y, 0.79);
        vec3 skyGlass = mix(vec3(0.11, 0.23, 0.30), vec3(0.34, 0.51, 0.59), bay.y);
        vec3 glass = mix(skyGlass, vec3(0.50, 0.43, 0.32), step(0.65, colHash) * 0.48);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, windowMask);

        // Sills, street-level shopfronts, awnings, entrances and floor cornices
        float sill = step(0.15, bay.x) * step(bay.x, 0.83)
          * step(0.22, bay.y) * step(bay.y, 0.28);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.81, 0.73), sill * 0.75);

        float shop = step(vFacadeUv.y, 0.74) * step(0.08, bay.x) * step(bay.x, 0.92);
        vec3 shopColor = mix(vec3(0.14, 0.21, 0.24), vec3(0.28, 0.20, 0.16), colHash);
        diffuseColor.rgb = mix(diffuseColor.rgb, shopColor, shop * 0.70);

        float entrance = step(vFacadeUv.y, 0.85) * step(0.2, fract(vFacadeUv.x * 0.25))
          * step(fract(vFacadeUv.x * 0.25), 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.17, 0.13), entrance);

        float trim = step(bay.y, 0.07) * step(0.1, vFacadeUv.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.84, 0.73), trim * 0.65);
      } else if (diffuseColor.b > 0.44) {
        // Single-multiply Andean clay-tile & architectural deck roof differentiation
        diffuseColor.rgb *= mix(vec3(1.04, 0.60, 0.44), vec3(0.82, 0.84, 0.86), step(0.555, diffuseColor.g));
      }
    `
    );
}
