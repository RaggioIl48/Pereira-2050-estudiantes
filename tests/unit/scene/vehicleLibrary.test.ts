import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Box3, Vector3 } from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  animateVehicle, instantiateVehicle, loadVehicleTemplate, releaseVehicle, trafficModelFor, VEHICLE_LIBRARY, type VehicleModelId,
} from "../../../src/scene/vehicles/vehicleLibrary";

const manifest = JSON.parse(readFileSync(resolve("public/models/vehicles/manifest.json"), "utf8")) as {
  vehicles: { id: VehicleModelId; dimensionsM: { width: number; height: number; length: number }; wheelRadiusM: { front: number } }[];
};
const fetches: string[] = [];

describe("urban vehicle library (Gemini) for traffic and driving", () => {
  // jsdom has no blob URLs or image decoding: the embedded PNG textures decode to a 1×1 stand-in,
  // while geometry, scale, nodes and materials come from the delivered GLB files.
  let blobs = 0;
  beforeAll(() => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 1, height: 1, close: () => undefined })));
    URL.createObjectURL = () => `blob:vehicle-${++blobs}`;
    URL.revokeObjectURL = () => undefined;
  });
  beforeAll(() => vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.startsWith("blob:")) return new Response(new Uint8Array(4));
    fetches.push(url);
    if (url.includes("missing")) return new Response("", { status: 404 });
    return new Response(readFileSync(resolve("public", url.replace(/^\//, ""))));
  })));
  afterAll(() => vi.unstubAllGlobals());

  it("loads every delivered GLB once, at real size, standing on Y = 0 and facing +Z", async () => {
    for (const entry of manifest.vehicles) {
      expect(VEHICLE_LIBRARY[entry.id].wheelRadiusM).toBe(entry.wheelRadiusM.front);
      const template = await loadVehicleTemplate(entry.id, "/");
      const size = new Box3().setFromObject(template).getSize(new Vector3());
      expect(size.x).toBeCloseTo(entry.dimensionsM.width, 1);
      expect(size.y).toBeCloseTo(entry.dimensionsM.height, 1);
      expect(size.z).toBeCloseTo(entry.dimensionsM.length, 1);
      expect(new Box3().setFromObject(template).min.y).toBeCloseTo(0, 3);
      // The front wheels sit on the +Z half of the vehicle.
      const vehicle = instantiateVehicle(entry.id, template);
      // One node per wheel of the manifest, never its sub-meshes (they would roll twice).
      expect(vehicle.wheels.length).toBe(entry.id === "motocicleta-urbana" ? 2 : 4);
      const front = vehicle.wheels.filter((w) => /front|_f[lr]$/.test(w.name));
      expect(front.length).toBeGreaterThan(0);
      for (const wheel of front) expect(wheel.getWorldPosition(new Vector3()).z).toBeGreaterThan(0);
      // Wheels touch the road: their lowest point is the ground plane.
      const lowest = Math.min(...vehicle.wheels.map((w) => new Box3().setFromObject(w).min.y));
      expect(lowest).toBeCloseTo(0, 2);
    }
    await loadVehicleTemplate("taxi-urbano", "/");
    expect(fetches.filter((u) => u.includes("taxi-urbano")).length).toBe(1);
  });

  it("clones share geometry and materials with the template", async () => {
    const template = await loadVehicleTemplate("compacto-urbano", "/");
    const a = instantiateVehicle("compacto-urbano", template), b = instantiateVehicle("compacto-urbano", template);
    const meshes = (o: typeof a.object) => { const out: { geometry: unknown; material: unknown }[] = []; o.traverse((c) => { if ("geometry" in c) out.push(c as never); }); return out; };
    const [ma, mb] = [meshes(a.object), meshes(b.object)];
    expect(ma.length).toBeGreaterThan(0);
    ma.forEach((m, i) => {
      expect(m.geometry).toBe(mb[i].geometry);
      expect(m.material).toBe(mb[i].material);
    });
  });

  it("rolls the wheels by distance and steers the front ones", async () => {
    const vehicle = instantiateVehicle("taxi-urbano", await loadVehicleTemplate("taxi-urbano", "/"));
    animateVehicle(vehicle, 0.29 * Math.PI, 0.3);
    for (const wheel of vehicle.wheels) expect(wheel.rotation.x).toBeCloseTo(Math.PI, 6);
    for (const node of vehicle.steering) expect(node.rotation.y).toBeCloseTo(0.3, 6);
  });

  it("falls back to the procedural prototype when a GLB is missing", async () => {
    await expect(loadVehicleTemplate("buseta-urbana", "/missing/")).rejects.toThrow();
    const stand = instantiateVehicle("buseta-urbana", undefined);
    expect(stand.fallback).toBe(true);
    expect(stand.object.children.length).toBeGreaterThan(0);
    // Rendered as <primitive dispose={null}>, the instance loses its own `dispose`: release still works.
    (stand.object as unknown as { dispose: unknown }).dispose = null;
    expect(() => releaseVehicle(stand)).not.toThrow();
  });

  it("draws buses as busetas and cars as a stable mix of taxis, compact cars and motorcycles", () => {
    expect(trafficModelFor("bus", "veh_3")).toBe("buseta-urbana");
    const models = Array.from({ length: 200 }, (_, i) => trafficModelFor("car", `veh_${i}`));
    expect(new Set(models)).toEqual(new Set(["taxi-urbano", "compacto-urbano", "motocicleta-urbana"]));
    expect(trafficModelFor("car", "veh_7")).toBe(trafficModelFor("car", "veh_7"));
  });
});
