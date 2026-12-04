import { create } from "zustand";

/**
 * "simple": the guided editor for students (a few big actions, plain language).
 * "advanced": the full toolbox and property panels. Both edit the same project through the same commands.
 */
export type UiMode = "simple" | "advanced";

export const UI_MODE_KEY = "pereira3d.ui.mode";

function readMode(): UiMode {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("modo");
    if (fromUrl === "avanzado") return "advanced";
    if (fromUrl === "sencillo") return "simple";
    return window.localStorage.getItem(UI_MODE_KEY) === "advanced" ? "advanced" : "simple";
  } catch {
    return "simple";
  }
}

function writeMode(mode: UiMode): void {
  try {
    window.localStorage.setItem(UI_MODE_KEY, mode);
  } catch {
    // The choice is only a convenience: the editor works without storage.
  }
}

interface UiModeState {
  mode: UiMode;
  setMode: (mode: UiMode) => void;
}

export const useUiMode = create<UiModeState>((set) => ({
  mode: readMode(),
  setMode: (mode) => {
    writeMode(mode);
    set({ mode });
  },
}));
