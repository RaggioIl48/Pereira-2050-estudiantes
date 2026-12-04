import { Group, Object3D } from "three";
import { loadBundledBuildingModel } from "../modelLoader";
import { createVehicleModel, VehicleModel, type VehicleType } from "../geometry/vehicleGeometry";
import type { TrafficKind } from "../../sim/traffic";

// Urban vehicle library (GEMINI-VEHICLES-LIBRARY, public/models/vehicles/manifest.json) for traffic (4C)
// and driving (4D). Each GLB is loaded once through the shared model loader and cloned per vehicle:
// clones share geometry, textures and materials. Pivot: centred on the ground contact plane (Y = 0),
// front +Z, in metres. If a GLB fails, the procedural prototype of the same class stands in.

export type VehicleModelId = "taxi-urbano" | "compacto-urbano" | "buseta-urbana" | "motocicleta-urbana";

export const VEHICLE_LIBRARY: Record<VehicleModelId, { url: string; fallback: VehicleType; wheelRadiusM: number; lengthM: number }> = {
  "taxi-urbano": { url: "models/vehicles/taxi-urbano.glb", fallback: "car", wheelRadiusM: 0.29, lengthM: 4.015 },
  "compacto-urbano": { url: "models/vehicles/compacto-urbano.glb", fallback: "car", wheelRadiusM: 0.31, lengthM: 4.14 },
  "buseta-urbana": { url: "models/vehicles/buseta-urbana.glb", fallback: "urbanBus", wheelRadiusM: 0.44, lengthM: 7.5 },
  "motocicleta-urbana": { url: "models/vehicles/motocicleta-urbana.glb", fallback: "car", wheelRadiusM: 0.3, lengthM: 1.96 },
};

/** The car the driving mode uses. */
export const DRIVE_VEHICLE: VehicleModelId = "compacto-urbano";

/**
 * Model of a traffic vehicle, stable for its id: buses are busetas; cars are taxis, compact cars or
 * motorcycles. The simulation keeps its two classes; only the drawing varies.
 */
export function trafficModelFor(kind: TrafficKind, id: string): VehicleModelId {
  if (kind === "bus") return "buseta-urbana";
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const slot = hash % 20;
  return slot < 8 ? "taxi-urbano" : slot < 17 ? "compacto-urbano" : "motocicleta-urbana";
}

/** Loaded templates by URL: one load per GLB for every vehicle that uses it. */
const templates = new Map<string, Promise<Group>>();

/** The shared template of a model, loaded on first use; rejects if the GLB cannot be used. */
export function loadVehicleTemplate(id: VehicleModelId, baseUrl = import.meta.env.BASE_URL): Promise<Group> {
  const url = baseUrl + VEHICLE_LIBRARY[id].url;
  let pending = templates.get(url);
  if (!pending) {
    pending = loadBundledBuildingModel(url, new AbortController().signal).then(({ object }) => {
      // The loader fits buildings in a unit box; vehicles keep their real size in metres.
      object.scale.set(1, 1, 1);
      object.traverse((child) => {
        child.castShadow = true;
        child.receiveShadow = true;
        // Library resources are shared by every clone: disposing one vehicle must not free them.
        const mesh = child as { material?: { userData: Record<string, unknown> } | { userData: Record<string, unknown> }[] };
        for (const material of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) material.userData.shared = true;
      });
      return object;
    });
    // A failed load is retried on the next request instead of being cached.
    pending.catch(() => templates.delete(url));
    templates.set(url, pending);
  }
  return pending;
}

export interface VehicleInstance {
  object: Object3D;
  /** Wheel nodes to roll and the radius they roll with; steering nodes turn the front wheels. */
  wheels: Object3D[];
  steering: Object3D[];
  wheelRadiusM: number;
  /** Whether this is the procedural stand-in. */
  fallback: boolean;
}

/** One vehicle: a clone of the loaded template, or the procedural prototype when there is none. */
export function instantiateVehicle(id: VehicleModelId, template: Group | undefined): VehicleInstance {
  const spec = VEHICLE_LIBRARY[id];
  if (!template) {
    return { object: createVehicleModel(spec.fallback), wheels: [], steering: [], wheelRadiusM: spec.wheelRadiusM, fallback: true };
  }
  const object = template.clone(true);
  const wheels: Object3D[] = [];
  const steering: Object3D[] = [];
  // A wheel node holds sub-meshes named like it: only the outermost node rolls, or it would roll twice.
  const outermost = (child: Object3D, prefix: RegExp) => prefix.test(child.name) && !(child.parent && prefix.test(child.parent.name));
  object.traverse((child) => {
    if (outermost(child, /^wheel_/)) wheels.push(child);
    if (outermost(child, /^steer_/)) steering.push(child);
  });
  return { object, wheels, steering, wheelRadiusM: spec.wheelRadiusM, fallback: false };
}

/**
 * Frees what a vehicle owns: only a procedural stand-in owns geometry and materials (clones share the
 * library's). Calls the prototype's method directly, because rendering it as an R3F `<primitive
 * dispose={null}>` replaces the instance's own `dispose` property.
 */
export function releaseVehicle(vehicle: VehicleInstance): void {
  if (vehicle.fallback) VehicleModel.prototype.dispose.call(vehicle.object as VehicleModel);
}

/** Rolls the wheels by the distance travelled and turns the steering nodes. */
export function animateVehicle(vehicle: VehicleInstance, distanceM: number, steerRad = 0): void {
  const roll = distanceM / vehicle.wheelRadiusM;
  for (const wheel of vehicle.wheels) wheel.rotation.x += roll;
  for (const node of vehicle.steering) node.rotation.y = steerRad;
}
