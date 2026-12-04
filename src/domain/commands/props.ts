import type { UrbanProject, Vec2 } from "../types";
import { checkTreePlacement, ELEMENT_ID_PATTERN } from "../propPlacement";
import { normalizeDeg } from "../math";

/**
 * Plants a tree of the urban-elements library (one undoable step). The project comes back unchanged when
 * the id repeats, the element name is not valid or the spot is not allowed (see `checkTreePlacement`).
 */
export function addProp(project: UrbanProject, elementId: string, position: Vec2, newId: string, rotationDeg = 0): UrbanProject {
  if (!ELEMENT_ID_PATTERN.test(elementId) || !newId || !Number.isFinite(rotationDeg)) return project;
  if ((project.props ?? []).some((p) => p.id === newId)) return project;
  if (!checkTreePlacement(project, position).ok) return project;
  const prop = { id: newId, elementId, position: { x: position.x, z: position.z }, rotationDeg: normalizeDeg(rotationDeg) };
  return { ...project, props: [...(project.props ?? []), prop] };
}

export function removeProp(project: UrbanProject, id: string): UrbanProject {
  if (!(project.props ?? []).some((p) => p.id === id)) return project;
  return { ...project, props: (project.props ?? []).filter((p) => p.id !== id) };
}
