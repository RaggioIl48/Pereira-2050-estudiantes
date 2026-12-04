import { create } from "zustand";
import { computeBridgeDecks } from "../domain/geometry/bridges";
import { buildStreetSurface, gradeTerrainToStreets, StreetSurface } from "../domain/geometry/gradeProfile";
import { GroundFn, heightAt, TerrainGrid } from "../domain/terrain";
import { Junction, Road } from "../domain/types";
import { GRADED_STREETS } from "../domain/world/streetGrades";
import { enforceGobernacionUnderpassTrenches } from "../domain/world/gobernacionTerrain";

export type WorldStatus = "demo" | "loading" | "ready" | "error";

/** What the graded terrain was derived from; an unchanged input needs no new terrain. */
export interface StreetGradeInputs {
  roads: readonly (Road | undefined)[];
  junctions: readonly Junction[];
}

interface WorldState {
  status: WorldStatus;
  /** Conditioned terrain before street grading. Never modified. */
  baseTerrain: TerrainGrid | null;
  /** Terrain everyone stands on: the base terrain cut and filled under the graded streets. */
  terrain: TerrainGrid | null;
  streets: StreetSurface | null;
  streetInputs: StreetGradeInputs | null;
  errorMessage: string | null;
  groundAt: GroundFn;
  setLoading: () => void;
  setReady: (terrain: TerrainGrid, roads?: readonly Road[], junctions?: readonly Junction[]) => void;
  applyStreetGrades: (roads: readonly Road[], junctions: readonly Junction[]) => void;
  setError: (message: string) => void;
}

const flatGround: GroundFn = () => 0;

export function streetGradeInputs(roads: readonly Road[], junctions: readonly Junction[]): StreetGradeInputs {
  const byId = new Map(roads.map((r) => [r.id, r]));
  const graded = GRADED_STREETS.map((g) => byId.get(g.roadId));
  const connected = new Set(GRADED_STREETS.filter((g) => g.maxGrade !== undefined && byId.has(g.roadId)).map((g) => g.roadId));
  // Fixed junctions read their approaches, which can blend with the next junction along those roads.
  for (let depth = 0; depth < 2 && connected.size > 0; depth++) {
    const touching = junctions.filter((j) => j.members.some((m) => connected.has(m.roadId)));
    for (const junction of touching) {
      for (const { roadId } of junction.members) connected.add(roadId);
    }
  }
  return { roads: [...new Set([...graded, ...[...connected].map((id) => byId.get(id))])], junctions };
}

export function sameStreetGradeInputs(a: StreetGradeInputs | null, b: StreetGradeInputs): boolean {
  const sameJunctions = a !== null && (a.junctions === b.junctions || (a.junctions.length === 0 && b.junctions.length === 0));
  return a !== null && sameJunctions && a.roads.length === b.roads.length
    && a.roads.every((road, i) => road === b.roads[i]);
}

function gradedWorld(base: TerrainGrid, roads: readonly Road[], junctions: readonly Junction[]) {
  const baseGround: GroundFn = (x, z) => heightAt(base, x, z);
  const decks = computeBridgeDecks(roads, junctions, baseGround);
  const streets = buildStreetSurface(roads, junctions, decks, baseGround, GRADED_STREETS);
  const terrain = gradeTerrainToStreets(base, streets);
  const enforced = enforceGobernacionUnderpassTrenches(terrain, roads);
  const groundAt: GroundFn = (x, z) => heightAt(enforced, x, z);
  return { terrain: enforced, streets, groundAt, streetInputs: streetGradeInputs(roads, junctions) };
}

export const useWorldStore = create<WorldState>((set, get) => ({
  status: "demo",
  baseTerrain: null,
  terrain: null,
  streets: null,
  streetInputs: null,
  errorMessage: null,
  groundAt: flatGround,
  setLoading: () => set({ status: "loading" }),
  setReady: (terrain, roads, junctions) => {
    const graded = roads ? gradedWorld(terrain, roads, junctions ?? []) : null;
    set({
      status: "ready",
      baseTerrain: terrain,
      terrain: graded?.terrain ?? terrain,
      streets: graded?.streets ?? null,
      streetInputs: graded?.streetInputs ?? null,
      errorMessage: null,
      groundAt: graded?.groundAt ?? ((x, z) => heightAt(terrain, x, z)),
    });
  },
  applyStreetGrades: (roads, junctions) => {
    const base = get().baseTerrain;
    if (!base || sameStreetGradeInputs(get().streetInputs, streetGradeInputs(roads, junctions))) return;
    set(gradedWorld(base, roads, junctions));
  },
  setError: (errorMessage) => set({ status: "error", errorMessage }),
}));
