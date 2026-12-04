/**
 * Layer of shadow-only stand-ins (PERF-MOTOR): meshes on it are drawn by the sun's shadow camera and
 * never by the view camera nor the raycaster, so a layer can cast shadows from cheaper geometry than
 * it shows. `SunLight` enables it on its shadow camera.
 */
export const SHADOW_PROXY_LAYER = 1;
