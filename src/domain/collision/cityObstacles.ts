import { bridgeSupports } from "../geometry/bridges";
import { worldFootprint } from "../geometry/footprint";
import { DECK_PARAPET_HEIGHT_M, hasDeckParapet } from "../geometry/roadMesh";
import type { GroundFn } from "../terrain";
import type { Building, Junction, Road, Vec2 } from "../types";
import type { Obstacle, ObstacleIndex } from "./obstacles";
import { LA_REBECA_FURNITURE_SOURCE, laRebecaFurnitureObstacles, type LaRebecaColliders } from "./laRebecaColliders";
import {
  PARQUE_ARBOLEDA_FURNITURE_SOURCE,
  parqueArboledaFurnitureObstacles,
  type ParqueArboledaColliders,
} from "./parqueArboledaColliders";
import {
  UTP_ACCESS_FURNITURE_SOURCE,
  utpAccessFurnitureObstacles,
  type UtpAccessColliders,
} from "./utpAccessColliders";
import { offsetPolyline } from "./shapes";
import { STRUCTURE_BRIDGE_IDS, structureObstacles, type StructureColliderSet } from "./structureColliders";

// The solids of the city, derived from the project data the renderer also draws from: footprints,
// bridge decks, their parapets and piers, and the structure assets. Each one keeps a stable source id
// so that an edit replaces only what it changed.

/** Depth of a generic deck, from its pavement to its underside. */
export const DECK_DEPTH_M = 1.4;
/** A deck is a ceiling only where something can pass under it; nearer the ground it is the abutment. */
const DECK_CEILING_MIN_CLEARANCE_M = 2.5;
/** The ceiling's top, under the lowest pavement of its span. */
const DECK_CEILING_TOP_GAP_M = 0.6;
/** The drawn parapet is a sheet at the deck edge; its solid is this thick, outside the carriageway. */
const PARAPET_HALF_THICKNESS_M = 0.1;
/** Radius of the generic pier drawn by BridgeStructures (a 1.2 m-scaled unit cylinder). */
const PIER_RADIUS_M = 1.2;

export const buildingSource = (id: string) => `building:${id}`;
export const bridgeSource = (id: string) => `bridge:${id}`;

export function buildingObstacles(building: Building, groundAt: GroundFn): Obstacle[] {
  const points = worldFootprint(building);
  if (points.length < 3) return [];
  let low = Infinity, high = -Infinity;
  for (const p of points) {
    const g = groundAt(p.x, p.z);
    low = Math.min(low, g);
    high = Math.max(high, g);
  }
  const source = buildingSource(building.id);
  // From under its foundation to over its roof: the floor sits up to the highest ground under it.
  return [{ id: `${source}#0`, source, kind: "building", shape: { kind: "polygon", points }, yMin: low - 1, yMax: high + building.height + 1 }];
}

/**
 * Parapets where the deck draws them, the deck's underside where something can pass under it, and the
 * generic piers the renderer draws (bridges with a structure asset draw the asset's instead).
 */
export function bridgeObstacles(
  road: Road,
  decks: ReadonlyMap<string, number>,
  groundAt: GroundFn,
  openings: readonly { at: Vec2; radius: number }[] = []
): Obstacle[] {
  if (!road.bridge || road.nodes.length < 2) return [];
  const source = bridgeSource(road.id);
  const out: Obstacle[] = [];
  const half = road.width / 2;
  const deckOf = (i: number) => decks.get(road.nodes[i].id) ?? groundAt(road.nodes[i].position.x, road.nodes[i].position.z);
  const points = road.nodes.map((n) => n.position);

  if (hasDeckParapet(road)) {
    for (const side of [-1, 1]) {
      const edge = offsetPolyline(points, side * (half + PARAPET_HALF_THICKNESS_M));
      // One wall per span, interrupted where another road joins the deck at its level.
      for (let i = 1; i < edge.length; i++) {
        const open = openings.some((o) => Math.hypot(points[i].x - o.at.x, points[i].z - o.at.z) < o.radius
          || Math.hypot(points[i - 1].x - o.at.x, points[i - 1].z - o.at.z) < o.radius);
        if (open) continue;
        const low = Math.min(deckOf(i - 1), deckOf(i)), high = Math.max(deckOf(i - 1), deckOf(i));
        out.push({
          id: `${source}#parapet${side}:${i}`, source, kind: "parapet",
          shape: { kind: "wall", points: [edge[i - 1], edge[i]], halfThickness: PARAPET_HALF_THICKNESS_M },
          yMin: low - 0.2, yMax: high + DECK_PARAPET_HEIGHT_M,
        });
      }
    }
  }

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.01) continue;
    const deckA = deckOf(i - 1), deckB = deckOf(i);
    let clearance = Infinity;
    for (let t = 0; t <= 1.0001; t += Math.min(1, 2 / len)) {
      clearance = Math.min(clearance, deckA + (deckB - deckA) * t - groundAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t));
    }
    if (clearance < DECK_CEILING_MIN_CLEARANCE_M) continue;
    const nx = -(b.z - a.z) / len * half, nz = (b.x - a.x) / len * half;
    out.push({
      id: `${source}#deck:${i}`, source, kind: "deck",
      shape: { kind: "polygon", points: [
        { x: a.x + nx, z: a.z + nz }, { x: b.x + nx, z: b.z + nz }, { x: b.x - nx, z: b.z - nz }, { x: a.x - nx, z: a.z - nz },
      ] },
      // Its top stays well under the pavement: a body riding up the same sloping deck is on it, not under it.
      yMin: Math.min(deckA, deckB) - DECK_DEPTH_M, yMax: Math.min(deckA, deckB) - DECK_CEILING_TOP_GAP_M,
    });
  }

  if (!STRUCTURE_BRIDGE_IDS.has(road.id)) {
    bridgeSupports([road], decks, groundAt).forEach((c, k) => {
      const ring: Vec2[] = [];
      for (let j = 0; j < 8; j++) ring.push({ x: c.x + Math.cos((j * Math.PI) / 4) * PIER_RADIUS_M, z: c.z + Math.sin((j * Math.PI) / 4) * PIER_RADIUS_M });
      out.push({ id: `${source}#pier:${k}`, source, kind: "pier", shape: { kind: "polygon", points: ring }, yMin: c.bottom - 0.5, yMax: c.top - DECK_DEPTH_M });
    });
  }
  return out;
}

/** Where ordinary roads join a bridge at an interior node: its parapet opens there. */
export function deckOpenings(roads: readonly Road[], junctions: readonly Junction[]): Map<string, { at: Vec2; radius: number }[]> {
  const byId = new Map(roads.map((r) => [r.id, r]));
  const out = new Map<string, { at: Vec2; radius: number }[]>();
  for (const j of junctions) {
    for (const m of j.members) {
      const road = byId.get(m.roadId);
      if (!road?.bridge) continue;
      const idx = road.nodes.findIndex((n) => n.id === m.nodeId);
      if (idx <= 0 || idx >= road.nodes.length - 1) continue;
      const joining = j.members.filter((o) => o.roadId !== road.id).map((o) => byId.get(o.roadId)).filter((r): r is Road => !!r);
      if (joining.length === 0) continue;
      const list = out.get(road.id) ?? [];
      list.push({ at: road.nodes[idx].position, radius: Math.max(...joining.map((r) => r.width)) / 2 + road.width / 2 + 2 });
      out.set(road.id, list);
    }
  }
  return out;
}

export interface CityObstacleInputs {
  buildings: readonly Building[];
  roads: readonly Road[];
  junctions: readonly Junction[];
  decks: ReadonlyMap<string, number>;
  groundAt: GroundFn;
  /** The structure assets of the dataset (the Gobernación set for `pereira-ampliada`). */
  structures?: StructureColliderSet | null;
  laRebeca?: LaRebecaColliders | null;
  parqueArboleda?: ParqueArboledaColliders | null;
  utpAccess?: UtpAccessColliders | null;
}

/** What the last sync saw, so that the next one replaces only what changed. */
export interface CitySyncState {
  buildings: Map<string, Building>;
  /** The array last synced: an edit usually replaces one element in place. */
  buildingList: readonly Building[];
  roads: readonly Road[];
  junctions: readonly Junction[];
  decks: ReadonlyMap<string, number>;
  groundAt: GroundFn;
  structures: StructureColliderSet | null;
  laRebeca: LaRebecaColliders | null;
  parqueArboleda: ParqueArboledaColliders | null;
  utpAccess: UtpAccessColliders | null;
}

export interface SyncReport {
  buildingsReplaced: number;
  buildingsRemoved: number;
  bridgesRebuilt: number;
  ms: number;
}

/**
 * Brings `index` up to date with the project. Buildings are compared by identity (edits replace the
 * object), so moving, re-heighting or demolishing one building touches only that building's cells.
 * Bridge solids are rebuilt only when the roads, junctions, decks or terrain change.
 */
export function syncCityObstacles(index: ObstacleIndex, inputs: CityObstacleInputs, previous?: CitySyncState): { state: CitySyncState; report: SyncReport } {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const structures = inputs.structures ?? null;
  const laRebeca = inputs.laRebeca ?? null;
  const parqueArboleda = inputs.parqueArboleda ?? null;
  const utpAccess = inputs.utpAccess ?? null;
  const zoneChanged = laRebeca !== (previous?.laRebeca ?? null);
  const arboledaChanged = parqueArboleda !== (previous?.parqueArboleda ?? null);
  const utpChanged = utpAccess !== (previous?.utpAccess ?? null);
  const terrainChanged = previous?.groundAt !== inputs.groundAt;
  let replaced = 0, removed = 0, bridges = 0;
  let seen: Map<string, Building>;
  const list = inputs.buildings;
  const sameShape = previous && !terrainChanged && previous.buildingList.length === list.length;
  if (sameShape && previous.buildingList === list) seen = previous.buildings;
  else if (sameShape && list.every((b, i) => b.id === previous.buildingList[i].id)) {
    // Same buildings in the same order (a move, a new height, a new look): replace what changed.
    seen = previous.buildings;
    for (let i = 0; i < list.length; i++) {
      if (list[i] === previous.buildingList[i]) continue;
      seen.set(list[i].id, list[i]);
      index.replaceSource(buildingSource(list[i].id), buildingObstacles(list[i], inputs.groundAt));
      replaced++;
    }
  } else {
    seen = new Map<string, Building>();
    for (const b of list) {
      seen.set(b.id, b);
      if (!terrainChanged && previous?.buildings.get(b.id) === b) continue;
      index.replaceSource(buildingSource(b.id), buildingObstacles(b, inputs.groundAt));
      replaced++;
    }
    for (const id of previous?.buildings.keys() ?? []) {
      if (seen.has(id)) continue;
      index.removeSource(buildingSource(id));
      removed++;
    }
  }
  const roadsChanged = !previous || terrainChanged || previous.roads !== inputs.roads || previous.junctions !== inputs.junctions || previous.decks !== inputs.decks;
  if (roadsChanged) {
    const openings = deckOpenings(inputs.roads, inputs.junctions);
    const current = new Set<string>();
    const earlier = new Map((previous?.roads ?? []).filter((r) => r.bridge).map((r) => [r.id, r]));
    for (const road of inputs.roads) {
      if (!road.bridge) continue;
      current.add(road.id);
      const before = earlier.get(road.id);
      if (!terrainChanged && previous && before === road && previous.decks === inputs.decks) continue;
      index.replaceSource(bridgeSource(road.id), bridgeObstacles(road, inputs.decks, inputs.groundAt, openings.get(road.id)));
      bridges++;
    }
    for (const road of previous?.roads ?? []) {
      if (road.bridge && !current.has(road.id)) index.removeSource(bridgeSource(road.id));
    }
  }
  if (structures !== previous?.structures) {
    for (const asset of previous?.structures?.assets ?? []) index.removeSource(`structure:${asset.assetId}`);
    for (const asset of structures?.assets ?? []) index.replaceSource(`structure:${asset.assetId}`, structureObstacles(asset));
  }
  if (zoneChanged) {
    for (const asset of previous?.laRebeca?.manifest.structureColliders.assets ?? []) {
      index.removeSource(`structure:${asset.assetId}`);
    }
    for (const asset of laRebeca?.manifest.structureColliders.assets ?? []) {
      index.replaceSource(`structure:${asset.assetId}`, structureObstacles(asset));
    }
  }
  if (zoneChanged || (laRebeca && terrainChanged)) {
    index.replaceSource(LA_REBECA_FURNITURE_SOURCE, laRebeca ? laRebecaFurnitureObstacles(laRebeca, inputs.groundAt) : []);
  }
  if (arboledaChanged) {
    for (const asset of previous?.parqueArboleda?.manifest.structureColliders.assets ?? []) {
      index.removeSource(`structure:${asset.assetId}`);
    }
    for (const asset of parqueArboleda?.manifest.structureColliders.assets ?? []) {
      index.replaceSource(`structure:${asset.assetId}`, structureObstacles(asset));
    }
  }
  if (arboledaChanged || (parqueArboleda && terrainChanged)) {
    index.replaceSource(
      PARQUE_ARBOLEDA_FURNITURE_SOURCE,
      parqueArboleda ? parqueArboledaFurnitureObstacles(parqueArboleda, inputs.groundAt) : []
    );
  }
  if (utpChanged) {
    for (const asset of previous?.utpAccess?.manifest.structureColliders.assets ?? []) {
      index.removeSource(`structure:${asset.assetId}`);
    }
    for (const asset of utpAccess?.manifest.structureColliders.assets ?? []) {
      index.replaceSource(`structure:${asset.assetId}`, structureObstacles(asset));
    }
  }
  if (utpChanged || (utpAccess && terrainChanged)) {
    index.replaceSource(
      UTP_ACCESS_FURNITURE_SOURCE,
      utpAccess ? utpAccessFurnitureObstacles(utpAccess, inputs.groundAt) : []
    );
  }
  const ms = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
  return {
    state: { buildings: seen, buildingList: list, roads: inputs.roads, junctions: inputs.junctions, decks: inputs.decks, groundAt: inputs.groundAt, structures, laRebeca, parqueArboleda, utpAccess },
    report: { buildingsReplaced: replaced, buildingsRemoved: removed, bridgesRebuilt: bridges, ms },
  };
}
