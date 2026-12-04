import { beforeEach, describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { TrafficControls } from "../../src/ui/TrafficControls";
import { useEditorStore } from "../../src/state/editorStore";
import { TRAFFIC_RADIUS_M, useTrafficStore } from "../../src/state/trafficStore";
import { useProjectStore } from "../../src/state/projectStore";

describe("traffic controls (4C)", () => {
  beforeEach(() => {
    useTrafficStore.getState().stop();
    useEditorStore.setState({ cameraFocus: { x: 120, z: -40 } });
  });

  it("starts traffic around the camera focus, pauses, speeds up and shows the clock, without touching the project", () => {
    const project = useProjectStore.getState().project;
    render(<TrafficControls />);
    fireEvent.click(screen.getByTestId("traffic-toggle"));
    expect(useTrafficStore.getState().area).toEqual({ centre: { x: 120, z: -40 }, radiusM: TRAFFIC_RADIUS_M });
    expect(screen.getByTestId("traffic-clock").textContent).toContain("Día 1 — 06:00");
    fireEvent.click(screen.getByTestId("traffic-pause"));
    expect(useTrafficStore.getState().paused).toBe(true);
    fireEvent.click(screen.getByTestId("traffic-speed"));
    expect(useTrafficStore.getState().speed).toBe(3);
    act(() => useTrafficStore.getState().report(3600, 40));
    expect(screen.getByTestId("traffic-clock").textContent).toContain("Día 1 — 07:00 · 40 vehículos");
    fireEvent.click(screen.getByTestId("traffic-toggle"));
    expect(useTrafficStore.getState().enabled).toBe(false);
    expect(useProjectStore.getState().project).toBe(project);
  });
});
