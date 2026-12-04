import { describe, it, expect } from "vitest";
import {
  moveBuilding,
  rotateBuilding,
  rotateBuildingBy,
  updateBuilding,
} from "../../../../src/domain/commands/buildings";
import { UrbanProject, Building } from "../../../../src/domain/types";
import { BUILDING_LIMITS, WORLD_BOUNDS } from "../../../../src/domain/constants";

describe("domain/commands/buildings", () => {
  const initialBuilding: Building = {
    id: "bld_1",
    type: "comercial",
    label: "Edificio Test",
    position: { x: 10, z: 20 },
    rotationDeg: 45,
    width: 20,
    depth: 30,
    height: 15,
  };

  const sampleProject: UrbanProject = {
    schemaVersion: 1,
    metadata: {
      name: "Proyecto Test",
      createdAt: "2026-10-30T10:00:00.000Z",
      updatedAt: "2026-10-30T10:00:00.000Z",
      units: "m",
      disclaimer: "Maqueta conceptual",
    },
    buildings: [initialBuilding],
    roads: [],
    areas: [],
  };

  describe("moveBuilding", () => {
    it("cambia solo position y no muta el original", () => {
      const moved = moveBuilding(sampleProject, "bld_1", { x: 50, z: -80 });

      expect(moved).not.toBe(sampleProject);
      expect(moved.buildings[0].position).toEqual({ x: 50, z: -80 });
      // Other fields remain untouched
      expect(moved.buildings[0].id).toBe("bld_1");
      expect(moved.buildings[0].width).toBe(initialBuilding.width);
      expect(moved.buildings[0].depth).toBe(initialBuilding.depth);
      expect(moved.buildings[0].height).toBe(initialBuilding.height);
      expect(moved.buildings[0].rotationDeg).toBe(initialBuilding.rotationDeg);
      // Original project is unchanged
      expect(sampleProject.buildings[0].position).toEqual({ x: 10, z: 20 });
    });

    it("clamps position to world bounds", () => {
      const moved = moveBuilding(sampleProject, "bld_1", { x: 500, z: -500 });
      expect(moved.buildings[0].position.x).toBe(WORLD_BOUNDS.maxX);
      expect(moved.buildings[0].position.z).toBe(WORLD_BOUNDS.minZ);
    });

    it("retorna proyecto sin cambios si el id no existe", () => {
      const res = moveBuilding(sampleProject, "bld_non_existent", { x: 0, z: 0 });
      expect(res).toBe(sampleProject);
    });

    it("retorna proyecto sin cambios si las coordenadas no son finitas", () => {
      const res = moveBuilding(sampleProject, "bld_1", { x: NaN, z: 0 });
      expect(res).toBe(sampleProject);
    });
  });

  describe("rotateBuilding", () => {
    it("normaliza ángulos correctamente (-15 -> 345, 370 -> 10)", () => {
      const res1 = rotateBuilding(sampleProject, "bld_1", -15);
      expect(res1.buildings[0].rotationDeg).toBe(345);

      const res2 = rotateBuilding(sampleProject, "bld_1", 370);
      expect(res2.buildings[0].rotationDeg).toBe(10);
    });

    it("mantiene inmutable el id", () => {
      const res = rotateBuilding(sampleProject, "bld_1", 90);
      expect(res.buildings[0].id).toBe("bld_1");
    });

    it("retorna proyecto sin cambios si el id no existe", () => {
      const res = rotateBuilding(sampleProject, "bld_none", 90);
      expect(res).toBe(sampleProject);
    });
  });

  describe("rotateBuildingBy", () => {
    it("incrementa la rotación acumulativa", () => {
      const res = rotateBuildingBy(sampleProject, "bld_1", 15);
      expect(res.buildings[0].rotationDeg).toBe(60);
    });
  });

  describe("updateBuilding", () => {
    it("actualiza dimensiones válidas sin mutar el id ni el original", () => {
      const updated = updateBuilding(sampleProject, "bld_1", {
        width: 40,
        depth: 50,
        height: 60,
      });

      expect(updated.buildings[0].width).toBe(40);
      expect(updated.buildings[0].depth).toBe(50);
      expect(updated.buildings[0].height).toBe(60);
      expect(updated.buildings[0].id).toBe("bld_1");
      // Original project unchanged
      expect(sampleProject.buildings[0].width).toBe(20);
    });

    it("rechaza dimensiones menores al mínimo permitido", () => {
      const resZero = updateBuilding(sampleProject, "bld_1", { width: 0 });
      expect(resZero).toBe(sampleProject);

      const resNegative = updateBuilding(sampleProject, "bld_1", {
        height: -5,
      });
      expect(resNegative).toBe(sampleProject);
    });

    it("rechaza dimensiones mayores al máximo permitido", () => {
      const res = updateBuilding(sampleProject, "bld_1", {
        depth: BUILDING_LIMITS.maxDepth + 1,
      });
      expect(res).toBe(sampleProject);
    });

    it("rechaza valores no finitos (NaN) en dimensiones", () => {
      const res = updateBuilding(sampleProject, "bld_1", { width: NaN });
      expect(res).toBe(sampleProject);
    });

    it("rechaza rotationDeg no finito (NaN) devolviendo la misma referencia", () => {
      const res = updateBuilding(sampleProject, "bld_1", { rotationDeg: NaN });
      expect(res).toBe(sampleProject);
    });

    it("retorna proyecto sin cambios si el id no existe", () => {
      const res = updateBuilding(sampleProject, "bld_none", { width: 50 });
      expect(res).toBe(sampleProject);
    });
  });
});
