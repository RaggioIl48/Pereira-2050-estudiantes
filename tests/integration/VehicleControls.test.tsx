import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Toolbox } from "../../src/ui/toolbox/Toolbox";
import { useEditorStore } from "../../src/state/editorStore";
import { useProjectStore } from "../../src/state/projectStore";

describe("vehicles in the same city", () => {
  it("shows prototypes from the toolbar and leaves the project untouched", () => {
    const project=useProjectStore.getState().project;
    render(<Toolbox />);
    const button=screen.getByRole("button",{name:"Ver vehículos de prueba"});
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(useEditorStore.getState().placeRequest).toMatchObject({x:35,z:35});
    expect(useProjectStore.getState().project).toBe(project);
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });
});
