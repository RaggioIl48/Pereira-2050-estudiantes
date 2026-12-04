import * as THREE from "three";
import type { DecalId, StreetKitManifest } from "../../domain/world/streetKit";

const url = (path: string) => `${import.meta.env.BASE_URL}${path}`;

function finish(manifest: StreetKitManifest, id: string) {
  const pbr = manifest.pbrSets.find((entry) => entry.id === id);
  if (!pbr) throw new Error(`Unknown street kit finish: ${id}`);
  return pbr;
}

function loadTexture(loader: THREE.TextureLoader, path: string, meters: number, colour: boolean) {
  const map = loader.load(url(path));
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.setScalar(1 / meters);
  map.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.anisotropy = 4;
  return map;
}

function loadFinish(loader: THREE.TextureLoader, manifest: StreetKitManifest, id: string) {
  const spec = finish(manifest, id);
  const { maps, tileSizeM } = spec;
  const map = loadTexture(loader, maps.diff.path, tileSizeM, true);
  const normal = loadTexture(loader, maps.normal.path, tileSizeM, false);
  const arm = loadTexture(loader, maps.arm.path, tileSizeM, false);
  return { spec, map, normal, arm, gain: spec.recommendedAlbedo / spec.meanLuminanceLinear };
}

function pbrMaterial(set: ReturnType<typeof loadFinish>) {
  return new THREE.MeshStandardMaterial({
    name: set.spec.id, map: set.map, normalMap: set.normal,
    aoMap: set.arm, roughnessMap: set.arm, metalnessMap: set.arm,
    roughness: 1, metalness: 1, side: THREE.DoubleSide,
    color: new THREE.Color().setScalar(set.gain),
  });
}

function blendAged(
  material: THREE.MeshStandardMaterial, urban: ReturnType<typeof loadFinish>, aged: ReturnType<typeof loadFinish>,
) {
  material.color.setScalar(1);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.kitAgedColor = { value: aged.map };
    shader.uniforms.kitAgedNormal = { value: aged.normal };
    shader.uniforms.kitAgedArm = { value: aged.arm };
    shader.vertexShader = `attribute float asphaltWear;
      attribute float asphaltCoverage;
      varying float vAsphaltCoverage;
      varying float vAsphaltWear;
      varying vec2 vStreetMeters;
      ${shader.vertexShader}`.replace("#include <uv_vertex>", `#include <uv_vertex>
      vAsphaltWear = asphaltWear;
      vAsphaltCoverage = asphaltCoverage;
      vStreetMeters = uv;`);
    const meters = aged.spec.tileSizeM.toFixed(3);
    const agedUv = `(vStreetMeters / ${meters})`;
    const replaceChunk = (source: string, name: keyof typeof THREE.ShaderChunk, from: string, to: string) =>
      source.replace(`#include <${name}>`, THREE.ShaderChunk[name].replace(from, to));
    let fragment = `varying float vAsphaltWear;
      varying float vAsphaltCoverage;
      varying vec2 vStreetMeters;
      uniform sampler2D kitAgedColor;
      uniform sampler2D kitAgedNormal;
      uniform sampler2D kitAgedArm;
      ${shader.fragmentShader}`;
    fragment = replaceChunk(fragment, "map_fragment", "diffuseColor *= sampledDiffuseColor;", `
      vec3 kitColor = mix(sampledDiffuseColor.rgb * ${urban.gain.toFixed(5)},
        texture2D(kitAgedColor, ${agedUv}).rgb * ${aged.gain.toFixed(5)}, vAsphaltWear);
      // Match the neighboring procedural pavement at the end of the PBR fade.
      diffuseColor.rgb *= mix(vec3(0.112, 0.125, 0.146), kitColor, vAsphaltCoverage);`);
    fragment = replaceChunk(fragment, "normal_fragment_maps",
      "vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;",
      `vec3 kitNormal = mix(texture2D(normalMap, vNormalMapUv).xyz,
        texture2D(kitAgedNormal, ${agedUv}).xyz, vAsphaltWear);
      vec3 mapN = mix(vec3(0.5, 0.5, 1.0), kitNormal, vAsphaltCoverage) * 2.0 - 1.0;`);
    for (const [chunk, sampler, uv] of [
      ["roughnessmap_fragment", "roughnessMap", "vRoughnessMapUv"],
      ["metalnessmap_fragment", "metalnessMap", "vMetalnessMapUv"],
      ["aomap_fragment", "aoMap", "vAoMapUv"],
    ] as const) {
      const sample = `texture2D( ${sampler}, ${uv} )`;
      fragment = replaceChunk(fragment, chunk, sample,
        `mix(vec4(1.0, 0.94, 0.0, 1.0), mix(${sample}, texture2D(kitAgedArm, ${agedUv}), vAsphaltWear), vAsphaltCoverage)`);
    }
    shader.fragmentShader = fragment;
  };
}

export function createStreetKitMaterials(manifest: StreetKitManifest) {
  const loader = new THREE.TextureLoader();
  const urban = loadFinish(loader, manifest, "pereira_asphalt_urban");
  const aged = loadFinish(loader, manifest, "pereira_asphalt_aged");
  const sidewalk = loadFinish(loader, manifest, "pereira_sidewalk_concrete");
  const curb = loadFinish(loader, manifest, "pereira_curb_gutter");
  const asphalt = pbrMaterial(urban);
  blendAged(asphalt, urban, aged);
  const concrete = pbrMaterial(sidewalk);
  const kerb = pbrMaterial(curb);
  const verge = new THREE.MeshLambertMaterial({ color: "#77735c", side: THREE.DoubleSide });
  const decals = new Map<DecalId, THREE.MeshStandardMaterial>();
  for (const id of ["decal_linea_carril_blanca_discontinua", "decal_paso_cebra", "decal_linea_doble_amarilla"] as const) {
    const spec = manifest.decals.find((entry) => entry.id === id)!;
    const map = loadTexture(loader, spec.path, 1, true);
    decals.set(id, new THREE.MeshStandardMaterial({
      name: id, map, roughness: 0.7, side: THREE.DoubleSide, transparent: true, alphaTest: 0.3,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
  }
  return {
    asphalt, concrete, curb: kerb, verge, decals,
    dispose() {
      for (const set of [urban, aged, sidewalk, curb]) {
        set.map.dispose();
        set.normal.dispose();
        set.arm.dispose();
      }
      for (const material of [asphalt, concrete, kerb, verge, ...decals.values()]) material.dispose();
      for (const { map } of decals.values()) map?.dispose();
    },
  };
}

export type StreetKitMaterials = ReturnType<typeof createStreetKitMaterials>;
