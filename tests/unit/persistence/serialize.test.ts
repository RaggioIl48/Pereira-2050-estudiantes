import { describe, it, expect } from "vitest";
import {
  serializeProject,
  parseProject,
  buildExportFilename,
  CURRENT_SCHEMA_VERSION,
} from "../../../src/persistence/serialize";
import { defaultProject } from "../../../src/seed/defaultProject";
import { UrbanProject } from "../../../src/domain/types";
import { worldToProject, WorldData } from "../../../src/domain/world/worldToProject";
import fs from "fs";

describe("Persistencia: serialización y parsing (G1-T10)", () => {
  it("CURRENT_SCHEMA_VERSION es 3 (apariencia de edificios, 4B)", () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(3);
  });

  it("buildExportFilename formatea correctamente con nombre, minúsculas, sin acentos y guiones", () => {
    const project: UrbanProject = {
      ...defaultProject,
      metadata: {
        ...defaultProject.metadata,
        name: "Pereira Centro (Plaza & Viaducto) — Maqueta!",
      },
    };
    const filename = buildExportFilename(project, "2026-11-07T12:00:00Z");
    expect(filename).toBe("pereira3d-pereira-centro-plaza-viaducto-maqueta-2026-11-07.json");
  });

  it("ida y vuelta exacta con toEqual en defaultProject y proyectos con cruces, ríos y footprint", () => {
    const now = "2026-11-07T12:30:00.000Z";
    const fullProject: UrbanProject = {
      ...defaultProject,
      schemaVersion: 3,
      roads: [
        {
          id: "road_1",
          type: "calle",
          width: 8,
          nodes: [
            { id: "node_1", position: { x: -10, z: -10 } },
            { id: "node_2", position: { x: 10, z: 10 } },
          ],
        },
      ],
      junctions: [
        {
          id: "junc_1",
          members: [
            { roadId: "road_1", nodeId: "node_1" },
            { roadId: "road_1", nodeId: "node_2" },
          ],
        },
      ],
      waterways: [
        {
          id: "wat_1",
          kind: "river",
          label: "Río Otún",
          points: [
            { x: -50, z: -50 },
            { x: 50, z: 50 },
          ],
        },
      ],
    };

    const serialized = serializeProject(fullProject, now);
    expect(serialized).not.toContain("\n");
    const result = parseProject(serialized);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.project).toEqual({
      ...fullProject,
      metadata: {
        ...fullProject.metadata,
        updatedAt: now,
      },
    });
  });

  it("rechaza JSON inválido con mensaje exacto", () => {
    const result = parseProject("{ invalid json ");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual(["El archivo no es JSON válido"]);
  });

  it("[], null y '' devuelven error sin lanzar excepción", () => {
    for (const input of ["[]", "null", "", "   "]) {
      const result = parseProject(input);
      expect(result.ok).toBe(false);
    }
  });

  it("versión faltante o inválida devuelve mensaje exacto", () => {
    const noVersion = JSON.stringify({ ...defaultProject, schemaVersion: undefined });
    const res1 = parseProject(noVersion);
    expect(res1.ok).toBe(false);
    if (!res1.ok) {
      expect(res1.errors).toEqual(["El archivo no indica una versión de esquema válida"]);
    }

    const badVersion = JSON.stringify({ ...defaultProject, schemaVersion: 0 });
    const res2 = parseProject(badVersion);
    expect(res2.ok).toBe(false);
    if (!res2.ok) {
      expect(res2.errors).toEqual(["El archivo no indica una versión de esquema válida"]);
    }
  });

  it("versión 4 rechazada con mensaje exacto", () => {
    const v3 = JSON.stringify({ ...defaultProject, schemaVersion: 4 });
    const result = parseProject(v3);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual(["Este archivo es de una versión más nueva"]);
    }
  });

  it("versión 1 aceptada y normalizada a 3", () => {
    const v1 = {
      ...defaultProject,
      schemaVersion: 1,
      junctions: undefined,
      waterways: undefined,
    };
    const result = parseProject(JSON.stringify(v1));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.project.schemaVersion).toBe(3);
    expect(result.project.junctions).toEqual([]);
    expect(result.project.waterways).toEqual([]);
  });

  it("detecta ids duplicados", () => {
    const dup = {
      ...defaultProject,
      buildings: [
        defaultProject.buildings[0],
        { ...defaultProject.buildings[1], id: defaultProject.buildings[0].id },
      ],
    };
    const result = parseProject(JSON.stringify(dup));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toContain(`Id duplicado: ${defaultProject.buildings[0].id}`);
    }
  });

  it("detecta miembro de cruce que referencia un nodo inexistente", () => {
    const badJunc = {
      ...defaultProject,
      schemaVersion: 2,
      junctions: [
        {
          id: "junc_bad",
          members: [{ roadId: "road_1", nodeId: "node_nonexistent" }],
        },
      ],
    };
    const result = parseProject(JSON.stringify(badJunc));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toContain(
        "El cruce junc_bad referencia un nodo que no existe: node_nonexistent",
      );
    }
  });

  it("traduce errores de Zod con ruta y objeto claro", () => {
    const invalid = {
      ...defaultProject,
      buildings: [
        {
          ...defaultProject.buildings[0],
          width: 500, // max 200
        },
      ],
    };
    const result = parseProject(JSON.stringify(invalid));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.includes("anchura debe estar entre 1 y 200"))).toBe(true);
    }
  });

  it("valida y serializa con éxito el dataset real de Pereira", () => {
    if (!fs.existsSync("public/data/pereira-centro/world.json")) return;
    const world = JSON.parse(fs.readFileSync("public/data/pereira-centro/world.json", "utf8")) as WorldData;
    const project = worldToProject(world);
    const serialized = serializeProject(project, "2026-11-07T12:00:00Z");
    const result = parseProject(serialized);
    expect(result.ok).toBe(true);
  });
});
