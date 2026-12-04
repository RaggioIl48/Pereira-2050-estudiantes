import { describe, it, expect } from "vitest";
import * as THREE from "three";
import {
  VEHICLE_FORWARD_AXIS,
  VEHICLE_SPECS,
  buildVehicleGeometry,
  createVehicleModel,
  VehicleType,
} from "../../../src/scene/geometry/vehicleGeometry";
import { styleFacades } from "../../../src/scene/geometry/facadeMaterial";

describe("vehicleGeometry (AG-GRAFICA-MOVILIDAD-1)", () => {
  const types: VehicleType[] = ["car", "urbanBus", "articulatedBus"];

  it("define el eje hacia adelante explícito como +Z", () => {
    expect(VEHICLE_FORWARD_AXIS).toBe("+Z");
  });

  it("especifica dimensiones métricas realistas y notas de prototipo", () => {
    // Carro ligero: ~4.4m x 1.8m x 1.45m
    expect(VEHICLE_SPECS.car.length).toBeCloseTo(4.4, 1);
    expect(VEHICLE_SPECS.car.width).toBeCloseTo(1.8, 1);
    expect(VEHICLE_SPECS.car.height).toBeCloseTo(1.45, 1);

    // Bus urbano: ~11.5m x 2.55m x 3.2m
    expect(VEHICLE_SPECS.urbanBus.length).toBeGreaterThan(10);
    expect(VEHICLE_SPECS.urbanBus.length).toBeLessThan(13);
    expect(VEHICLE_SPECS.urbanBus.prototypeNotice).toContain("Prototipo");

    // Bus articulado: ~18.2m x 2.55m x 3.2m
    expect(VEHICLE_SPECS.articulatedBus.length).toBeGreaterThan(17);
    expect(VEHICLE_SPECS.articulatedBus.length).toBeLessThan(20);
    expect(VEHICLE_SPECS.articulatedBus.prototypeNotice).toContain("Prototipo");
  });

  types.forEach((type) => {
    it(`construye BufferGeometry finita con dimensiones exactas para ${type}`, () => {
      const geometry = buildVehicleGeometry(type);
      const posAttr = geometry.getAttribute("position");
      expect(posAttr).toBeDefined();

      // Verificar que todos los vértices son números finitos
      for (let i = 0; i < posAttr.count; i++) {
        expect(Number.isFinite(posAttr.getX(i))).toBe(true);
        expect(Number.isFinite(posAttr.getY(i))).toBe(true);
        expect(Number.isFinite(posAttr.getZ(i))).toBe(true);
      }

      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      const spec = VEHICLE_SPECS[type];

      const sizeX = box.max.x - box.min.x;
      const sizeY = box.max.y - box.min.y;
      const sizeZ = box.max.z - box.min.z;

      expect(sizeX).toBeCloseTo(spec.width, 1);
      expect(sizeY).toBeCloseTo(spec.height, 1);
      expect(sizeZ).toBeCloseTo(spec.length, 1);

      // Limpieza
      geometry.dispose();
    });

    it(`crea modelo Object3D estructurado y liberable para ${type}`, () => {
      const model = createVehicleModel(type);
      expect(model).toBeInstanceOf(THREE.Object3D);

      // Debe contener mallas hijas
      const meshes: THREE.Mesh[] = [];
      model.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          meshes.push(child as THREE.Mesh);
        }
      });
      expect(meshes.length).toBeGreaterThan(0);
      const wheels = meshes.filter((m) => m.name === "wheel");
      expect(wheels.length).toBeGreaterThanOrEqual(4);

      // Dispose no debe lanzar errores
      model.dispose();
    });
  });

  it("styleFacades inyecta variación arquitectónica por edificio, cubiertas y oclusión ambiental de calle", () => {
    const shader = {
      vertexShader: "#include <common>\nvoid main() {\n#include <begin_vertex>\n}",
      fragmentShader: "#include <common>\nvoid main() {\n#include <color_fragment>\n}",
    };
    styleFacades(shader);
    expect(shader.vertexShader).toContain("vFacadeUv");
    expect(shader.fragmentShader).toContain("colHash");
    expect(shader.fragmentShader).toContain("archTint");
    expect(shader.fragmentShader).toContain("else if (diffuseColor.b > 0.44)");
  });
});
