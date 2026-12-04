import { create } from "zustand";
import type { Vec2 } from "../domain/types";
import type { TrafficArea } from "../sim/traffic";

// Autonomous traffic controls (4C). The vehicles themselves live in the scene's frame loop; this store
// holds what the user chose and the clock the panel shows. Nothing here is saved with the project.

export type TrafficSpeed = 1 | 3;

interface TrafficStoreState {
  enabled: boolean;
  paused: boolean;
  speed: TrafficSpeed;
  count: number;
  seed: number;
  area: TrafficArea | null;
  /** Simulated seconds since traffic started; the panel shows them as a clock (src/sim/clock.ts). */
  seconds: number;
  vehicles: number;
  start: (centre: Vec2) => void;
  stop: () => void;
  togglePause: () => void;
  setSpeed: (speed: TrafficSpeed) => void;
  report: (seconds: number, vehicles: number) => void;
}

export const TRAFFIC_RADIUS_M = 450;
export const TRAFFIC_VEHICLES = 40;
export const TRAFFIC_SEED = 2050;

export const useTrafficStore = create<TrafficStoreState>((set) => ({
  enabled: false,
  paused: false,
  speed: 1,
  count: TRAFFIC_VEHICLES,
  seed: TRAFFIC_SEED,
  area: null,
  seconds: 0,
  vehicles: 0,
  start: (centre) => set({ enabled: true, paused: false, area: { centre: { x: centre.x, z: centre.z }, radiusM: TRAFFIC_RADIUS_M }, seconds: 0 }),
  stop: () => set({ enabled: false, area: null, seconds: 0, vehicles: 0 }),
  togglePause: () => set((s) => ({ paused: !s.paused })),
  setSpeed: (speed) => set({ speed }),
  report: (seconds, vehicles) => set({ seconds, vehicles }),
}));
