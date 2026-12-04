import { create } from "zustand";
import type { DriveCamera } from "../domain/driving";
import type { Vec2 } from "../domain/types";

// Free driving HUD state (4D): the chosen vehicle camera and what the dashboard shows. Not saved.

interface DriveStoreState {
  camera: DriveCamera;
  speedKmh: number;
  position: Vec2 | null;
  setCamera: (camera: DriveCamera) => void;
  report: (speedKmh: number, position: Vec2) => void;
}

export const useDriveStore = create<DriveStoreState>((set) => ({
  camera: "chase",
  speedKmh: 0,
  position: null,
  setCamera: (camera) => set({ camera }),
  report: (speedKmh, position) => set({ speedKmh, position }),
}));
