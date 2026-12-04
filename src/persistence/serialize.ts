import { UrbanProject, WorldBounds } from "../domain/types";
import { BUILDING_LIMITS, ROAD_LIMITS } from "../domain/constants";
import { getWorldBounds } from "../domain/bounds";
import { UrbanProjectSchema } from "./schema";
import { attachPinaresAlamos } from "../domain/world/pinaresAlamos";
import { attachLaRebecaInfill } from "../domain/world/laRebecaInfill";
import { attachSanJose } from "../domain/world/sanJoseSector";
import { ZodError } from "zod";

export type ImportResult =
  | { ok: true; project: UrbanProject }
  | { ok: false; errors: string[] };

export const CURRENT_SCHEMA_VERSION = 3;

/**
 * Serializes an UrbanProject into compact JSON (no indentation), updating metadata.updatedAt.
 */
export function serializeProject(project: UrbanProject, now: string): string {
  const clone: UrbanProject = {
    ...project,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    metadata: {
      ...project.metadata,
      updatedAt: now,
    },
  };
  return JSON.stringify(clone);
}

/**
 * Builds standard export filename: pereira3d-<nombre-en-minusculas-sin-acentos-con-guiones>-<AAAA-MM-DD>.json
 */
export function buildExportFilename(project: UrbanProject, now: string): string {
  const dateStr = now.slice(0, 10);
  const proposal = project.metadata?.proposal;
  // A delivered proposal is named after its group and title, so the teacher can tell the files apart.
  const rawName = proposal ? `${proposal.groupName} ${proposal.title}` : (project.metadata?.name ?? "proyecto");
  const slug = rawName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const cleanSlug = slug.length > 0 ? slug : "proyecto";
  return `pereira3d-${cleanSlug}-${dateStr}.json`;
}

function translateZodError(error: ZodError, raw: Record<string, unknown>): string[] {
  const messages: string[] = [];

  for (const issue of error.issues) {
    const path = issue.path;
    const topKey = path[0];
    const index = typeof path[1] === "number" ? path[1] : -1;
    const prop = path[2];

    if (topKey === "buildings" && index >= 0) {
      const buildings = (raw.buildings as Array<Record<string, unknown>>) ?? [];
      const item = buildings[index];
      const idStr = item?.id ? ` (${String(item.id)})` : "";
      if (prop === "width") {
        messages.push(`Edificio #${index + 1}${idStr}: anchura debe estar entre ${BUILDING_LIMITS.minWidth} y ${BUILDING_LIMITS.maxWidth}`);
        continue;
      }
      if (prop === "depth") {
        messages.push(`Edificio #${index + 1}${idStr}: profundidad debe estar entre ${BUILDING_LIMITS.minDepth} y ${BUILDING_LIMITS.maxDepth}`);
        continue;
      }
      if (prop === "height") {
        messages.push(`Edificio #${index + 1}${idStr}: altura debe estar entre ${BUILDING_LIMITS.minHeight} y ${BUILDING_LIMITS.maxHeight}`);
        continue;
      }
      if (prop === "footprint") {
        messages.push(`Edificio #${index + 1}${idStr}: la huella debe tener al menos 3 puntos con coordenadas entre -1 y 1`);
        continue;
      }
      messages.push(`Edificio #${index + 1}${idStr}: valor inválido en ${String(prop)} (${issue.message})`);
      continue;
    }

    if (topKey === "roads" && index >= 0) {
      const roads = (raw.roads as Array<Record<string, unknown>>) ?? [];
      const item = roads[index];
      const idStr = item?.id ? ` (${String(item.id)})` : "";
      if (prop === "width") {
        messages.push(`Carretera #${index + 1}${idStr}: anchura debe estar entre ${ROAD_LIMITS.minWidth} y ${ROAD_LIMITS.maxWidth}`);
        continue;
      }
      if (prop === "nodes") {
        messages.push(`Carretera #${index + 1}${idStr}: debe tener al menos 2 nodos`);
        continue;
      }
      messages.push(`Carretera #${index + 1}${idStr}: valor inválido en ${String(prop)} (${issue.message})`);
      continue;
    }

    if (topKey === "areas" && index >= 0) {
      const areas = (raw.areas as Array<Record<string, unknown>>) ?? [];
      const item = areas[index];
      const idStr = item?.id ? ` (${String(item.id)})` : "";
      if (prop === "polygon") {
        messages.push(`Área #${index + 1}${idStr}: debe tener al menos 3 vértices`);
        continue;
      }
      messages.push(`Área #${index + 1}${idStr}: valor inválido en ${String(prop)} (${issue.message})`);
      continue;
    }

    messages.push(`Error en ${path.join(".")}: ${issue.message}`);
  }

  return messages;
}

function checkPositionInBounds(pos: { x: number; z: number }, bounds: WorldBounds, margin = 50): boolean {
  return (
    pos.x >= bounds.minX - margin &&
    pos.x <= bounds.maxX + margin &&
    pos.z >= bounds.minZ - margin &&
    pos.z <= bounds.maxZ + margin
  );
}

/**
 * Parses and validates an UrbanProject from JSON text.
 */
export function parseProject(text: string): ImportResult {
  // Step 1: JSON parse
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["El archivo no es JSON válido"] };
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, errors: ["El archivo no es JSON válido"] };
  }

  const record = raw as Record<string, unknown>;

  // Step 2: schemaVersion validation
  const version = record.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    return { ok: false, errors: ["El archivo no indica una versión de esquema válida"] };
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    return { ok: false, errors: ["Este archivo es de una versión más nueva"] };
  }

  // Step 3: Normalize v1 to v2
  if (version === 1) {
    record.schemaVersion = 2;
    if (!Array.isArray(record.junctions)) {
      record.junctions = [];
    }
    if (!Array.isArray(record.waterways)) {
      record.waterways = [];
    }
  }
  // Step 3b: v2 to v3 only adds the optional building `appearance`; nothing else changes.
  if (record.schemaVersion === 2) {
    record.schemaVersion = 3;
  }

  const allErrors: string[] = [];

  // Step 4: Zod validation
  const zodResult = UrbanProjectSchema.safeParse(record);
  if (!zodResult.success) {
    const zodMessages = translateZodError(zodResult.error, record);
    allErrors.push(...zodMessages);
  }

  const project = (zodResult.success ? zodResult.data : record) as unknown as UrbanProject;

  // Step 5: Semantic checks (return all errors)
  const seenIds = new Set<string>();
  const roadNodeIdsByRoad = new Map<string, Set<string>>();

  const registerId = (id: unknown) => {
    if (typeof id === "string" && id.length > 0) {
      if (seenIds.has(id)) {
        allErrors.push(`Id duplicado: ${id}`);
      } else {
        seenIds.add(id);
      }
    }
  };

  const bounds = getWorldBounds(project);

  // Buildings
  if (Array.isArray(project.buildings)) {
    project.buildings.forEach((b, idx) => {
      registerId(b.id);
      if (b.position && typeof b.position.x === "number" && typeof b.position.z === "number") {
        if (!checkPositionInBounds(b.position, bounds)) {
          allErrors.push(`Edificio #${idx + 1} (${b.id}): posición fuera de los límites del proyecto`);
        }
      }
    });
  }

  // Roads
  if (Array.isArray(project.roads)) {
    project.roads.forEach((r, idx) => {
      registerId(r.id);
      const nodeSet = new Set<string>();
      if (Array.isArray(r.nodes)) {
        if (r.nodes.length < 2) {
          allErrors.push(`Carretera #${idx + 1} (${r.id}): debe tener al menos 2 nodos`);
        }
        r.nodes.forEach((n) => {
          registerId(n.id);
          nodeSet.add(n.id);
          if (n.position && typeof n.position.x === "number" && typeof n.position.z === "number") {
            if (!checkPositionInBounds(n.position, bounds)) {
              allErrors.push(`Nodo #${n.id} de carretera ${r.id}: posición fuera de los límites del proyecto`);
            }
          }
        });
      }
      roadNodeIdsByRoad.set(r.id, nodeSet);
    });
  }

  // Areas
  if (Array.isArray(project.areas)) {
    project.areas.forEach((a, idx) => {
      registerId(a.id);
      if (Array.isArray(a.polygon) && a.polygon.length < 3) {
        allErrors.push(`Área #${idx + 1} (${a.id}): debe tener al menos 3 vértices`);
      }
    });
  }

  // Planted elements (trees)
  if (Array.isArray(project.props)) {
    project.props.forEach((p) => registerId(p.id));
  }

  // Waterways
  if (Array.isArray(project.waterways)) {
    project.waterways.forEach((w) => {
      registerId(w.id);
    });
  }

  // Junctions
  if (Array.isArray(project.junctions)) {
    project.junctions.forEach((j) => {
      registerId(j.id);
      if (Array.isArray(j.members)) {
        for (const member of j.members) {
          const roadNodes = roadNodeIdsByRoad.get(member.roadId);
          if (!roadNodes || !roadNodes.has(member.nodeId)) {
            allErrors.push(`El cruce ${j.id} referencia un nodo que no existe: ${member.nodeId}`);
          }
        }
      }
    });
  }

  if (allErrors.length > 0) {
    return { ok: false, errors: allErrors };
  }

  return { ok: true, project: attachSanJose(attachLaRebecaInfill(attachPinaresAlamos(project, seenIds), seenIds), seenIds) };
}
