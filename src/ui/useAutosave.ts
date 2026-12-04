import { currentWorld } from "../persistence/worldSelection";
import { useEffect, useRef } from "react";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { useEditorStore } from "../state/editorStore";
import { createAutosave, createIndexedDbStore } from "../persistence/autosave";
import { UrbanProject } from "../domain/types";

let warnedStorageFailure = false;

export function useAutosave(): void {
  const project = useProjectStore((s) => s.project);
  const status = useWorldStore((s) => s.status);
  const setImportErrors = useEditorStore((s) => s.setImportErrors);

  const initialProjectRef = useRef<UrbanProject | null>(null);
  const isFirstReady = useRef(true);

  // When world status transitions to ready, record the loaded project reference
  useEffect(() => {
    if (status === "ready" && isFirstReady.current) {
      isFirstReady.current = false;
      initialProjectRef.current = project;
    }
  }, [status, project]);

  useEffect(() => {
    // 1. Never save in demo mode
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("demo")) {
      return;
    }

    // 2. Do not save before the city is loaded
    if (status !== "ready") {
      return;
    }

    // 3. The reference city shown for comparison is never saved over the proposal
    if (useProjectStore.getState().locked) {
      return;
    }

    // 4. Do not save if project is the freshly loaded reference
    if (project === initialProjectRef.current) {
      return;
    }

    const timer = setTimeout(() => {
      const store = createIndexedDbStore(currentWorld().database);
      const autosave = createAutosave(store);
      autosave
        .save(project, new Date().toISOString())
        .catch((err: unknown) => {
          if (!warnedStorageFailure) {
            warnedStorageFailure = true;
            setImportErrors([
              `No se pudo autoguardar el proyecto en este navegador: ${String(err)}`,
            ]);
          }
        });
    }, 2000);

    return () => clearTimeout(timer);
  }, [project, status, setImportErrors]);
}
