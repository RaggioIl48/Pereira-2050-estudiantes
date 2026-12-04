import React, { useRef, useState } from "react";
import { createModelAsset, MAX_MODEL_BYTES } from "../persistence/modelAsset";
import { addModelBuilding } from "../domain/commands/modelBuildings";
import { generateBuildingId } from "../domain/ids";
import { getWorldBounds } from "../domain/bounds";
import { worldFootprint } from "../domain/geometry/footprint";
import { footprintsOverlap } from "../domain/geometry/overlap";
import { useProjectStore } from "../state/projectStore";
import { useEditorStore } from "../state/editorStore";
import { Building, UrbanProject, Vec2 } from "../domain/types";

function findPosition(project: UrbanProject, building: Building, origin: Vec2): Vec2 | null {
  const bounds = getWorldBounds(project);
  const existing = project.buildings.map((b) => {
    const polygon = worldFootprint(b);
    return {
      polygon,
      minX: Math.min(...polygon.map((p) => p.x)),
      maxX: Math.max(...polygon.map((p) => p.x)),
      minZ: Math.min(...polygon.map((p) => p.z)),
      maxZ: Math.max(...polygon.map((p) => p.z)),
    };
  });
  const step = Math.max(12, building.width, building.depth);
  for (let ring = 0; ring < 32; ring++) {
    for (let direction = 0; direction < (ring === 0 ? 1 : 16); direction++) {
      const position = {
        x: origin.x + Math.cos((direction * Math.PI) / 8) * ring * step,
        z: origin.z + Math.sin((direction * Math.PI) / 8) * ring * step,
      };
      const minX = position.x - building.width / 2,
        maxX = position.x + building.width / 2;
      const minZ = position.z - building.depth / 2,
        maxZ = position.z + building.depth / 2;
      if (minX < bounds.minX || maxX > bounds.maxX || minZ < bounds.minZ || maxZ > bounds.maxZ)
        continue;
      const polygon = worldFootprint({ ...building, position });
      if (
        !existing.some(
          (b) =>
            b.maxX >= minX &&
            b.minX <= maxX &&
            b.maxZ >= minZ &&
            b.minZ <= maxZ &&
            footprintsOverlap(polygon, b.polygon)
        )
      )
        return position;
    }
  }
  return null;
}

export const ModelImport: React.FC = () => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const importFile = async (file: File) => {
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      if (file.size > MAX_MODEL_BYTES)
        throw new Error("El GLB supera los 10 MB. Simplifícalo en Blender.");
      const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
        reader.readAsArrayBuffer(file);
      });
      const asset = createModelAsset(file.name, buffer);
      const { loadBuildingModel, disposeBuildingModel } = await import("../scene/modelLoader");
      const loaded = await loadBuildingModel(asset);
      const scale = Math.min(1, 200 / Math.max(loaded.size.x, loaded.size.y, loaded.size.z));
      const dimensions = {
        width: Math.max(1, loaded.size.x * scale),
        depth: Math.max(1, loaded.size.z * scale),
        height: Math.max(1, loaded.size.y * scale),
      };
      disposeBuildingModel(loaded.object);
      const project = useProjectStore.getState().project;
      const editor = useEditorStore.getState();
      const selection = editor.selection;
      const selected =
        selection?.kind === "building"
          ? project.buildings.find((b) => b.id === selection.id)
          : null;
      const id = generateBuildingId();
      const building: Building = {
        id,
        type: "otro",
        rotationDeg: 0,
        position: { x: 0, z: 0 },
        ...dimensions,
      };
      const position = findPosition(
        project,
        building,
        selected?.position ?? editor.placeRequest ?? { x: 35, z: 35 }
      );
      if (!position)
        throw new Error("No se encontró espacio libre cerca. Prueba desde otro lugar del mapa.");
      useProjectStore.getState().dispatch(addModelBuilding, id, position, asset, dimensions);
      editor.setLayer("buildings", true);
      editor.setActiveTool("select");
      editor.setViewMode("orbit");
      editor.selectBuilding(id);
      editor.goToPlace(position.x, position.z);
      setMessage(
        `${file.name} añadido. Puedes moverlo, rotarlo y ajustar sus dimensiones en Propiedades.`
      );
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "No se pudo importar el GLB.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-group">
      <button
        type="button"
        className="btn-tool"
        data-testid="btn-model-import"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? "Cargando modelo…" : "Añadir edificio de Blender (.glb)"}
      </button>
      <input
        ref={input}
        type="file"
        accept=".glb"
        data-testid="model-import-input"
        style={{ display: "none" }}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importFile(file);
        }}
      />
      <small>GLB con texturas incrustadas · máximo 10 MB · exterior editable.</small>
      {message && (
        <p role={failed ? "alert" : "status"} data-testid="model-import-status">
          {message}
        </p>
      )}
    </div>
  );
};
