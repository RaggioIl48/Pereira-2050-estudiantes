import React, { useEffect, useMemo, useState } from "react";
import { Mesh, type Group } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { removeProp } from "../domain/commands/props";
import { degToRad } from "../domain/math";
import type { PlacedProp } from "../domain/types";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { loadElementTemplate } from "./props/urbanElements";

const ignoreRays = () => undefined;
const meshRaycast = Mesh.prototype.raycast;

/**
 * Trees and other library elements the student placed. Each one is a clone of a shared model, put on the
 * terrain from the saved position, so loading a project rebuilds them exactly. They only take clicks while
 * the demolish tool is active; otherwise they let the terrain behind them receive the click.
 */
export const PlacedPropsLayer: React.FC = () => {
  const props = useProjectStore((s) => s.project.props);
  const [templates, setTemplates] = useState<ReadonlyMap<string, Group>>(new Map());

  const wanted = useMemo(() => [...new Set((props ?? []).map((p) => p.elementId))], [props]);
  useEffect(() => {
    let cancelled = false;
    for (const id of wanted) {
      if (templates.has(id)) continue;
      loadElementTemplate(id)
        .then((template) => {
          if (!cancelled) setTemplates((current) => new Map(current).set(id, template));
        })
        .catch((error: unknown) => console.warn("Elemento urbano no disponible.", error));
    }
    return () => {
      cancelled = true;
    };
  }, [wanted, templates]);

  if (!props || props.length === 0) return null;
  return (
    <group name="placed-props">
      {props.map((prop) => {
        const template = templates.get(prop.elementId);
        return template ? <PlacedPropModel key={prop.id} prop={prop} template={template} /> : null;
      })}
    </group>
  );
};

const PlacedPropModel: React.FC<{ prop: PlacedProp; template: Group }> = ({ prop, template }) => {
  const groundAt = useWorldStore((s) => s.groundAt);
  const demolishing = useEditorStore((s) => s.activeTool === "demolish" && s.editMode);
  const model = useMemo(() => template.clone(true), [template]);
  useEffect(() => {
    model.traverse((child) => {
      child.raycast = demolishing ? meshRaycast : ignoreRays;
      if (child instanceof Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [model, demolishing]);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0 || !demolishing) return;
    e.stopPropagation();
    useProjectStore.getState().dispatch(removeProp, prop.id);
  };

  return (
    <primitive
      object={model}
      position={[prop.position.x, groundAt(prop.position.x, prop.position.z), prop.position.z]}
      rotation={[0, degToRad(prop.rotationDeg), 0]}
      onPointerDown={onPointerDown}
    />
  );
};
