import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useWorldStore } from "../../state/worldStore";

interface AdaptiveResolutionProps {
  cap: number;
  initialCap: number;
  onChange: (cap: number) => void;
}

/** Adjust only resolution, after sustained frame pressure. The render loop stays continuous. */
export function AdaptiveResolution({ cap, initialCap, onChange }: AdaptiveResolutionProps): null {
  const ready = useWorldStore((s) => s.status === "ready");
  const sample = useRef({ seconds: 0, frames: 0, streak: 0 });

  useFrame((_, delta) => {
    const state = sample.current;
    if (!ready || document.hidden || delta > 0.25) {
      state.seconds = 0;
      state.frames = 0;
      state.streak = 0;
      return;
    }
    state.seconds += Math.min(delta, 0.05);
    state.frames++;
    if (state.seconds < 2) return;

    const secondsPerFrame = state.seconds / state.frames;
    state.seconds = 0;
    state.frames = 0;
    if (secondsPerFrame > 0.020) state.streak = Math.min(state.streak, 0) - 1;
    else if (secondsPerFrame < 0.017) state.streak = Math.max(state.streak, 0) + 1;
    else state.streak = 0;

    if (state.streak <= -2 || state.streak >= 3) {
      const next = Math.max(1, Math.min(initialCap, cap + Math.sign(state.streak) * 0.125));
      state.streak = 0;
      if (next !== cap) onChange(next);
    }
  });

  return null;
}
