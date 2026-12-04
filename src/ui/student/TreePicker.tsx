import React, { useEffect, useState } from "react";
import { swatchColor } from "../../domain/studentAppearance";
import { loadTreeCatalog, type UrbanElementInfo } from "../../scene/props/urbanElements";
import { useEditorStore } from "../../state/editorStore";

/** The colour that tells one tree from another: its flowers, or its leaves when it has none. */
function crownColor(tree: UrbanElementInfo): string {
  const materials = tree.materials ?? [];
  const pick = materials.find((m) => m.startsWith("Flower_")) ?? materials.find((m) => m.startsWith("Leaf_"));
  return pick ? swatchColor(pick) : "#4f7a3a";
}

/** Choice of tree for the planting tool, read from the same catalog as the rest of the urban elements. */
export const TreePicker: React.FC = () => {
  const selected = useEditorStore((s) => s.plantElementId);
  const setSelected = useEditorStore((s) => s.setPlantElementId);
  const [trees, setTrees] = useState<UrbanElementInfo[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadTreeCatalog()
      .then((list) => !cancelled && setTrees(list))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) return <p className="student-error" role="alert">No se pudieron cargar los árboles. Recarga la página.</p>;
  if (!trees) return <p className="student-hint">Cargando árboles…</p>;
  return (
    <div className="student-choices" data-testid="student-tree-picker" role="group" aria-label="Elige un árbol">
      {trees.map((tree) => (
        <button
          key={tree.id}
          type="button"
          className="student-choice"
          aria-pressed={selected === tree.id}
          data-testid={`student-tree-${tree.id}`}
          onClick={() => setSelected(tree.id)}
        >
          <span className="tree-dot" style={{ backgroundColor: crownColor(tree) }} aria-hidden="true" />
          <span>
            <strong>{tree.displayName}</strong>
            <span className="student-choice-detail">{Math.round(tree.dimensionsM.height)} m de alto · copa de {Math.round(tree.dimensionsM.width)} m</span>
          </span>
        </button>
      ))}
    </div>
  );
};
