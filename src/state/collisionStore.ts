import { create } from "zustand";
import type { SyncReport } from "../domain/collision/cityObstacles";
import { createObstacleIndex, type ObstacleIndex } from "../domain/collision/obstacles";
import type { Contact } from "../domain/collision/shapes";
import type { SurfaceSample, WalkablePlatform } from "../domain/collision/surfaces";
import type { TriangleSurface } from "../domain/collision/meshSurface";
import type { Road } from "../domain/types";

/** The drawn road surface while it matches `roads`, else nothing (the analytic profiles stand in). */
export function drawnPavementFor(drawn: DrawnRoads | null, roads: readonly Road[]): TriangleSurface | undefined {
  return drawn && drawn.roads === roads ? drawn.surface : undefined;
}

// The city's solid obstacles, kept for the whole session and updated per edit (CollisionSync). Derived
// from the project, never saved, and independent of what the renderer shows.

export interface BodyProbe {
  x: number;
  z: number;
  y: number;
  heading: number;
  contacts: readonly Contact[];
  support?: SurfaceSample;
  /** Collision substeps of the last frame. */
  substeps: number;
}

/** What the debug view counted around the body, for its legend. */
export interface DebugSummary {
  solids: Record<string, number>;
  discontinuities: number;
  overlaps: number;
  graphConflicts: number;
  sectors?: { visible: number; hidden: number };
}

/** The road surface as last drawn, with the roads it was drawn from. */
export interface DrawnRoads {
  roads: readonly Road[];
  surface: TriangleSurface;
}

const NO_PLATFORMS: readonly WalkablePlatform[] = [];

interface CollisionState {
  platforms: readonly WalkablePlatform[];
  /** Published by RoadsLayer; bodies stand on it while it matches the current roads. */
  drawnRoads: DrawnRoads | null;
  setDrawnRoads: (drawn: DrawnRoads | null) => void;
  debug: DebugSummary | null;
  setDebug: (summary: DebugSummary | null) => void;
  index: ObstacleIndex;
  /** Increments after every sync, for views that list obstacles. */
  version: number;
  lastSync: SyncReport | null;
  /** The body being driven or walked, for the debug view. Written only while it is open. */
  probe: BodyProbe | null;
  synced: (report: SyncReport, platforms?: readonly WalkablePlatform[]) => void;
  setProbe: (probe: BodyProbe | null) => void;
}

export const useCollisionStore = create<CollisionState>((set) => ({
  index: createObstacleIndex(),
  platforms: NO_PLATFORMS,
  version: 0,
  lastSync: null,
  probe: null,
  drawnRoads: null,
  setDrawnRoads: (drawnRoads) => set({ drawnRoads }),
  debug: null,
  setDebug: (debug) => set({ debug }),
  synced: (report, platforms = NO_PLATFORMS) => set((s) => ({ version: s.version + 1, lastSync: report, platforms })),
  setProbe: (probe) => set({ probe }),
}));
