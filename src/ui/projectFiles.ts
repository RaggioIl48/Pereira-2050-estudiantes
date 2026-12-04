import { currentWorld } from "../persistence/worldSelection";
import { createAutosave, createIndexedDbStore } from "../persistence/autosave";
import { buildExportFilename, parseProject, serializeProject, type ImportResult } from "../persistence/serialize";
import { locateSector } from "../domain/proposal";
import type { UrbanProject } from "../domain/types";
import { useEditorStore } from "../state/editorStore";
import { adoptProposal, proposalProject } from "../state/proposalStore";

/**
 * Downloads the project as a JSON file (a copy the student keeps outside the browser). It is the file a group
 * hands to the teacher: the whole editable city plus the description of the proposal.
 */
export function downloadProjectFile(project: UrbanProject): void {
  const now = new Date().toISOString();
  const blob = new Blob([serializeProject(project, now)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = buildExportFilename(project, now);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Deletes the saved proposal of this browser and reloads, which brings back the reference city. */
export async function discardSavedProposalAndReload(): Promise<void> {
  try {
    await createAutosave(createIndexedDbStore(currentWorld().database)).clear();
  } catch {
    // Nothing saved, or storage unavailable: reloading still shows the reference city.
  }
  window.location.reload();
}

/** Reads a project file the user chose, without touching the city on screen. */
export function readProjectFile(file: File): Promise<ImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(parseProject(String(reader.result ?? "")));
    reader.onerror = () => resolve({ ok: false, errors: ["No se pudo leer el archivo"] });
    reader.readAsText(file);
  });
}

/**
 * Opens a proposal file as the proposal on screen: the city is rebuilt from the file and the camera goes to
 * its sector. An invalid file changes nothing and its errors reach the error banner.
 */
export async function importProposalFile(file: File): Promise<ImportResult> {
  const result = await readProjectFile(file);
  const editor = useEditorStore.getState();
  if (!result.ok) {
    editor.setImportErrors(result.errors);
    return result;
  }
  adoptProposal(result.project);
  editor.setImportErrors([]);
  const sector = result.project.metadata.proposal?.sector;
  const target = sector ? locateSector(result.project, sector) : undefined;
  if (target) editor.goToPlace(target.x, target.z, target.placeId);
  return result;
}

export type SaveResult = { ok: true; at: string } | { ok: false; message: string };

/**
 * Saves the proposal now instead of waiting for the automatic save. The demo project never writes to
 * storage, because it would replace the saved city.
 */
export async function saveProposalNow(): Promise<SaveResult> {
  if (new URLSearchParams(window.location.search).has("demo")) {
    return { ok: false, message: "En el modo de demostración no se guarda." };
  }
  const at = new Date().toISOString();
  try {
    // While the reference city is on screen, what is saved is still the student's own project.
    await createAutosave(createIndexedDbStore(currentWorld().database)).save(proposalProject(), at);
  } catch {
    return { ok: false, message: "No se pudo guardar en este navegador. Descarga una copia para no perder tu trabajo." };
  }
  return { ok: true, at };
}
