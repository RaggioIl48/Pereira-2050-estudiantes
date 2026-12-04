import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BuildingAppearanceEditor } from "../../src/ui/BuildingAppearanceEditor";
import { useProjectStore } from "../../src/state/projectStore";
import type { Building, UrbanProject } from "../../src/domain/types";
import { CATHEDRAL_ID } from "../../src/domain/world/worldToProject";
import { modelGlb } from "../helpers/modelGlb";

const house: Building = { id: "casa", type: "residencial", position: { x: 0, z: 0 }, rotationDeg: 0, width: 11, depth: 13, height: 9 };
const project: UrbanProject = {
  schemaVersion: 3,
  metadata: { name: "P", createdAt: "2026-11-22", updatedAt: "2026-11-22", units: "m", disclaimer: "Aproximación" },
  buildings: [house, { ...house, id: CATHEDRAL_ID }], roads: [], areas: [],
};
const current = () => useProjectStore.getState().project.buildings[0];
const Editor = () => <BuildingAppearanceEditor building={useProjectStore((s) => s.project.buildings[0])} />;

describe("building editor (4B)", () => {
  beforeEach(() => {
    useProjectStore.getState().setProject(project);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(modelGlb())));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("paints the facade and roof of the editable volume, and undo puts them back", () => {
    render(<Editor />);
    fireEvent.change(screen.getByTestId("appearance-facade"), { target: { value: "Brick_b4583d" } });
    fireEvent.change(screen.getByTestId("appearance-roof"), { target: { value: "RoofTile_b5653c" } });
    expect(current().appearance).toEqual({ materials: { facade: "Brick_b4583d", roof: "RoofTile_b5653c" } });
    useProjectStore.getState().undo();
    expect(current().appearance).toEqual({ materials: { facade: "Brick_b4583d" } });
  });

  it("puts a catalog model on the building, then changes its variant and a material slot", async () => {
    render(<Editor />);
    fireEvent.change(screen.getByTestId("appearance-model"), { target: { value: "mod_vivienda_ladrillo_3p" } });
    await waitFor(() => expect(current().modelId).toBe("catalog_mod_vivienda_ladrillo_3p"));
    expect(useProjectStore.getState().project.models?.catalog_mod_vivienda_ladrillo_3p?.name).toBe("vivienda-ladrillo-3p.glb");
    fireEvent.change(screen.getByTestId("appearance-variant"), { target: { value: "panete_republicano" } });
    expect(current().appearance?.catalog?.variantId).toBe("panete_republicano");
    const wall = screen.getByTestId("appearance-slot-wall") as HTMLSelectElement;
    const other = [...wall.options].map((o) => o.value).find((v) => v !== wall.value)!;
    fireEvent.change(wall, { target: { value: other } });
    expect(current().appearance?.materials).toEqual({ Brick_b4583d: other });
    // The building's identity and pose are untouched.
    expect({ ...current(), modelId: undefined, appearance: undefined }).toEqual({ ...house, modelId: undefined, appearance: undefined });
    fireEvent.click(screen.getByTestId("appearance-reset"));
    expect(current()).toEqual(house);
    expect(useProjectStore.getState().project.models?.catalog_mod_vivienda_ladrillo_3p).toBeUndefined();
  });

  it("leaves emblematic buildings alone", () => {
    render(<BuildingAppearanceEditor building={useProjectStore.getState().project.buildings[1]} />);
    expect(screen.getByTestId("appearance-emblematic")).toBeTruthy();
    expect(screen.queryByTestId("appearance-model")).toBeNull();
  });
});
