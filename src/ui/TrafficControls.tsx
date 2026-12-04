import React from "react";
import { SECONDS_PER_TICK } from "../sim/constants";
import { getClock } from "../sim/clock";
import { useEditorStore } from "../state/editorStore";
import { useTrafficStore } from "../state/trafficStore";

const pad = (n: number) => String(n).padStart(2, "0");

/** Autonomous traffic (4C): start it around the current camera focus, pause it, speed it up. */
export const TrafficControls: React.FC = () => {
  const enabled = useTrafficStore((s) => s.enabled);
  const paused = useTrafficStore((s) => s.paused);
  const speed = useTrafficStore((s) => s.speed);
  const seconds = useTrafficStore((s) => s.seconds);
  const vehicles = useTrafficStore((s) => s.vehicles);
  const clock = getClock(Math.floor(seconds / SECONDS_PER_TICK));
  return (
    <div className="traffic-controls" data-testid="traffic-controls">
      <button type="button" aria-pressed={enabled} className={enabled ? "active" : ""} data-testid="traffic-toggle"
        title="Vehículos autónomos alrededor del punto que miras"
        onClick={() => {
          const store = useTrafficStore.getState();
          if (enabled) store.stop();
          else store.start(useEditorStore.getState().cameraFocus ?? { x: 0, z: 0 });
        }}>
        Tráfico
      </button>
      {enabled && (
        <>
          <button type="button" data-testid="traffic-pause" onClick={() => useTrafficStore.getState().togglePause()}>
            {paused ? "Reanudar" : "Pausa"}
          </button>
          <button type="button" data-testid="traffic-speed" onClick={() => useTrafficStore.getState().setSpeed(speed === 1 ? 3 : 1)}>
            ×{speed}
          </button>
          <span className="traffic-clock" data-testid="traffic-clock">
            Día {clock.day} — {pad(clock.hour)}:{pad(clock.minute)} · {vehicles} vehículos
          </span>
        </>
      )}
    </div>
  );
};
