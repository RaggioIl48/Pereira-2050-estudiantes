import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { RoadProperties } from "../../src/ui/RoadProperties";
import { useProjectStore } from "../../src/state/projectStore";
import { useEditorStore } from "../../src/state/editorStore";
import { Road } from "../../src/domain/types";

describe("RoadProperties integration (G1-T11 Contract)", () => {
  const sampleRoad: Road = {
    id: "road-test-1",
    type: "calle",
    label: "Avenida Central",
    width: 8,
    bridge: false,
    nodes: [
      { id: "node-1", position: { x: 0, z: 0 } },
      { id: "node-2", position: { x: 100, z: 0 } },
    ],
  };

  beforeEach(() => {
    useProjectStore.getState().resetToDefault();
    useEditorStore.getState().clearSelection();
    // Insert sample road into project
    const current = useProjectStore.getState().project;
    useProjectStore.getState().setProject({
      ...current,
      roads: [sampleRoad],
    });
    useEditorStore.getState().setSelection({ kind: "road", id: sampleRoad.id });
  });

  it("anchura 12 + Enter cambia el dato de la carretera", () => {
    render(<RoadProperties road={sampleRoad} nodeId={null} />);

    const widthInput = screen.getByTestId("road-width") as HTMLInputElement;
    expect(widthInput.value).toBe("8");

    fireEvent.change(widthInput, { target: { value: "12" } });
    fireEvent.keyDown(widthInput, { key: "Enter" });

    const roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.width).toBe(12);
  });

  it("anchura 50 muestra el error y no cambia nada", () => {
    render(<RoadProperties road={sampleRoad} nodeId={null} />);

    const widthInput = screen.getByTestId("road-width") as HTMLInputElement;
    fireEvent.change(widthInput, { target: { value: "50" } });
    fireEvent.keyDown(widthInput, { key: "Enter" });

    expect(screen.getByText(/Rango permitido: 2 a 40 m/i)).toBeDefined();

    const roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.width).toBe(8);
  });

  it("cambiar el tipo de vía en el select actualiza la carretera", () => {
    render(<RoadProperties road={sampleRoad} nodeId={null} />);

    const typeSelect = screen.getByTestId("road-type") as HTMLSelectElement;
    expect(typeSelect.value).toBe("calle");

    fireEvent.change(typeSelect, { target: { value: "avenida" } });

    const roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.type).toBe("avenida");
  });

  it("nombre vacío quita la etiqueta", () => {
    render(<RoadProperties road={sampleRoad} nodeId={null} />);

    const nameInput = screen.getByTestId("road-name") as HTMLInputElement;
    expect(nameInput.value).toBe("Avenida Central");

    fireEvent.change(nameInput, { target: { value: "" } });
    fireEvent.keyDown(nameInput, { key: "Enter" });

    const roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.label).toBeUndefined();
  });

  it("la casilla de puente cambia la propiedad bridge", () => {
    render(<RoadProperties road={sampleRoad} nodeId={null} />);

    const bridgeCheckbox = screen.getByTestId("road-bridge") as HTMLInputElement;
    expect(bridgeCheckbox.checked).toBe(false);

    fireEvent.click(bridgeCheckbox);

    const roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.bridge).toBe(true);
  });

  it("muestra ID estable, orden del nodo y campos X/Z al seleccionar un nodo", () => {
    render(<RoadProperties road={sampleRoad} nodeId="node-2" />);

    expect(screen.getByTestId("road-node-editor")).toBeDefined();
    expect(screen.getByTestId("road-node-id").textContent).toBe("node-2");
    expect(screen.getByTestId("road-node-order").textContent).toBe("2 / 2");

    const xInput = screen.getByTestId("road-node-x") as HTMLInputElement;
    const zInput = screen.getByTestId("road-node-z") as HTMLInputElement;
    expect(xInput.value).toBe("100");
    expect(zInput.value).toBe("0");
  });

  it("editar Posición X conserva Z, actualiza longitud y permite undo/redo en un paso", () => {
    render(<RoadProperties road={sampleRoad} nodeId="node-2" />);

    const xInput = screen.getByTestId("road-node-x") as HTMLInputElement;
    fireEvent.change(xInput, { target: { value: "150" } });
    fireEvent.keyDown(xInput, { key: "Enter" });

    const roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    const node2 = roadInStore?.nodes.find((n) => n.id === "node-2");
    expect(node2?.position).toEqual({ x: 150, z: 0 });

    // Undo restores 100
    act(() => {
      useProjectStore.getState().undo();
    });
    const afterUndo = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(afterUndo?.nodes.find((n) => n.id === "node-2")?.position).toEqual({ x: 100, z: 0 });

    // Redo restores 150
    act(() => {
      useProjectStore.getState().redo();
    });
    const afterRedo = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(afterRedo?.nodes.find((n) => n.id === "node-2")?.position).toEqual({ x: 150, z: 0 });
  });

  it("editar un nodo en intersección compartida mueve los nodos conectados en otras vías", async () => {
    const { connectNodes } = await import("../../src/domain/commands/roads");
    const road2: Road = {
      id: "road-test-2",
      type: "calle",
      width: 8,
      nodes: [
        { id: "node-a", position: { x: 100, z: 0 } },
        { id: "node-b", position: { x: 100, z: 50 } },
      ],
    };

    useProjectStore.getState().setProject({
      ...useProjectStore.getState().project,
      roads: [sampleRoad, road2],
    });
    useProjectStore.getState().dispatch(
      connectNodes,
      { roadId: sampleRoad.id, nodeId: "node-2" },
      { roadId: road2.id, nodeId: "node-a" },
      "junction-1"
    );

    render(<RoadProperties road={sampleRoad} nodeId="node-2" />);

    const zInput = screen.getByTestId("road-node-z") as HTMLInputElement;
    fireEvent.change(zInput, { target: { value: "45" } });
    fireEvent.keyDown(zInput, { key: "Enter" });

    const roads = useProjectStore.getState().project.roads;
    const r1 = roads.find((r) => r.id === sampleRoad.id);
    const r2 = roads.find((r) => r.id === road2.id);

    expect(r1?.nodes.find((n) => n.id === "node-2")?.position).toEqual({ x: 100, z: 45 });
    expect(r2?.nodes.find((n) => n.id === "node-a")?.position).toEqual({ x: 100, z: 45 });
  });

  it("entrada vacía o fuera de límites muestra error y preserva las coordenadas del nodo", () => {
    render(<RoadProperties road={sampleRoad} nodeId="node-2" />);

    const xInput = screen.getByTestId("road-node-x") as HTMLInputElement;
    fireEvent.change(xInput, { target: { value: "" } });
    fireEvent.keyDown(xInput, { key: "Enter" });

    expect(screen.getByTestId("error-road-node-x")).toBeDefined();
    let roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.nodes.find((n) => n.id === "node-2")?.position.x).toBe(100);

    // Fuera de límites (bounds estándar [-200, 200])
    fireEvent.change(xInput, { target: { value: "5000" } });
    fireEvent.keyDown(xInput, { key: "Enter" });
    expect(screen.getByTestId("error-road-node-x")).toBeDefined();

    roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.nodes.find((n) => n.id === "node-2")?.position.x).toBe(100);

    // Blur restaura el valor anterior
    fireEvent.blur(xInput);
    expect(xInput.value).toBe("100");
  });

  it("nodeId inexistente u obsoleto oculta el editor de nodo y mantiene usable el inspector de vía", () => {
    render(<RoadProperties road={sampleRoad} nodeId="stale-node" />);

    expect(screen.queryByTestId("road-node-editor")).toBeNull();
    expect(screen.queryByTestId("btn-remove-node")).toBeNull();

    // El ancho sigue siendo editable
    const widthInput = screen.getByTestId("road-width") as HTMLInputElement;
    fireEvent.change(widthInput, { target: { value: "14" } });
    fireEvent.keyDown(widthInput, { key: "Enter" });

    const roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.width).toBe(14);
  });

  it("muestra tunnel y layer (Nivel OSM) en solo lectura solo cuando están definidos", () => {
    const { unmount } = render(<RoadProperties road={sampleRoad} nodeId={null} />);
    expect(screen.queryByTestId("road-tunnel")).toBeNull();
    expect(screen.queryByTestId("road-layer")).toBeNull();
    unmount();

    const roadWithOsmFacts: Road = {
      ...sampleRoad,
      tunnel: true,
      layer: -1,
    };

    render(<RoadProperties road={roadWithOsmFacts} nodeId={null} />);
    expect(screen.getByTestId("road-tunnel").textContent).toBe("Sí");
    expect(screen.getByTestId("road-layer").textContent).toBe("-1");
  });

  it("cambiar de nodo mientras hay un borrador válido en NumericField aplica el borrador al nodo original al desmontarse", () => {
    const { rerender } = render(<RoadProperties road={sampleRoad} nodeId="node-1" />);

    const xInput = screen.getByTestId("road-node-x") as HTMLInputElement;
    expect(xInput.value).toBe("0");

    // Modificamos a 25 sin presionar Enter (queda borrador pendiente)
    fireEvent.change(xInput, { target: { value: "25" } });

    // Cambiamos selección a node-2 provocando rerender/desmontaje del NumericField del node-1
    rerender(<RoadProperties road={sampleRoad} nodeId="node-2" />);

    // El borrador se debió comitear al nodo original (node-1)
    const roadInStore = useProjectStore.getState().project.roads.find((r) => r.id === sampleRoad.id);
    expect(roadInStore?.nodes.find((n) => n.id === "node-1")?.position.x).toBe(25);

    // Y el input actual corresponde ahora al node-2
    const nextXInput = screen.getByTestId("road-node-x") as HTMLInputElement;
    expect(nextXInput.value).toBe("100");
  });
});
