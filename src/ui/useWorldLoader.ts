import { appendSectorToSave } from "../domain/world/sectorExpansion";
import { currentWorld } from "../persistence/worldSelection";
import { useEffect } from "react";
import { loadWorld } from "../persistence/loadWorld";
import { useProjectStore } from "../state/projectStore";
import { useEditorStore } from "../state/editorStore";
import { useWorldStore } from "../state/worldStore";
import { useProposalStore } from "../state/proposalStore";
import { createAutosave, createIndexedDbStore } from "../persistence/autosave";
import { ensureBolivarMonument } from "../domain/world/places";


/** Loads the Pereira dataset at startup. `?demo` keeps the small seed project, used by tests. */
export function useWorldLoader(): void {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("demo")) return;
    let cancelled = false;
    useWorldStore.getState().setLoading();
    loadWorld(`${import.meta.env.BASE_URL}${currentWorld().path}`)
      .then(async ({ project, terrain }) => {
        if (cancelled) return;
        let projectToUse = project;
        let fromSavedProposal = false;
        try {
          const store = createIndexedDbStore(currentWorld().database);
          const autosave = createAutosave(store);
          const autosaved = await autosave.load();
          if (autosaved) {
            if (autosaved.ok) {
              projectToUse = appendSectorToSave(autosaved.project, project);
              fromSavedProposal = true;
            } else {
              useEditorStore.getState().setImportErrors(autosaved.errors);
            }
          }
        } catch {
          // IndexedDB unavailable: proceed with raw dataset
        }
        if (cancelled) return;
        useEditorStore.getState().clearSelection();
        // The delivered data, kept apart so a proposal can always be compared with it.
        useProposalStore.getState().setReference(ensureBolivarMonument(project));
        useProjectStore.getState().setProject(projectToUse);
        // setProject adds the monument, so the reference is the project the store now holds.
        useProposalStore.getState().markLoaded(useProjectStore.getState().project, fromSavedProposal);
        useWorldStore.getState().setReady(terrain, projectToUse.roads, projectToUse.junctions ?? []);
      })
      .catch((error: unknown) => {
        if (!cancelled) useWorldStore.getState().setError(String(error));
      });
    return () => {
      cancelled = true;
    };
  }, []);
}
