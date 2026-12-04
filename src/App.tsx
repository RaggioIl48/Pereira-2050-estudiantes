import React from "react";
import { SceneCanvas } from "./scene/SceneCanvas";
import { ToolboxMenu } from "./ui/toolbox/ToolboxMenu";
import { SelectionDrawer } from "./ui/SelectionDrawer";
import { HelpPanel } from "./ui/HelpPanel";
import { ViewModeSwitch } from "./ui/ViewModeSwitch";
import { ViewBanner } from "./ui/student/ViewBanner";
import { DriveHud } from "./ui/DriveHud";
import { ErrorBanner } from "./ui/ErrorBanner";
import { ToolHint } from "./ui/ToolHint";
import { useProjectStore } from "./state/projectStore";
import { useWorldStore } from "./state/worldStore";
import { useEditorStore } from "./state/editorStore";
import { useWorldLoader } from "./ui/useWorldLoader";
import { useAutosave } from "./ui/useAutosave";
import { StudentEditor } from "./ui/student/StudentEditor";
import { useUiMode } from "./state/uiModeStore";
import { CollisionDebugLegend } from "./ui/CollisionDebugLegend";
import { collisionDebugEnabled } from "./scene/debug/collisionDebugFlag";

export const App: React.FC = () => {
  useWorldLoader();
  useAutosave();
  const metadata = useProjectStore((s) => s.project.metadata);
  const status = useWorldStore((s) => s.status);
  const worldError = useWorldStore((s) => s.errorMessage);
  const viewMode = useEditorStore((s) => s.viewMode);
  const mode = useUiMode((s) => s.mode);
  const collisionDebug = React.useMemo(() => collisionDebugEnabled(), []);
  const revision = document.querySelector<HTMLMetaElement>('meta[name="pereira-build-revision"]')?.content ?? "unknown";
  const shortRevision = revision === "unknown" ? "sin identificar" : revision.slice(0, 7) + (revision.endsWith("-dirty") ? "*" : "");

  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="brand-section">
          <h1 className="app-title">Pereira 3D</h1>
          <small className="build-revision" data-testid="build-revision" title={revision}>Versión {shortRevision}</small>
        </div>
        <div className="header-disclaimer">{metadata.disclaimer}</div>
      </header>

      {/* Main workspace: full-size 3D canvas; every panel floats over it */}
      <main className="app-main">
        <section className="viewport-center">
          <SceneCanvas />
          {mode === "simple" ? (
            <StudentEditor />
          ) : (
            <>
              <ToolboxMenu />
              <SelectionDrawer />
            </>
          )}
          {mode === "simple" && <ViewBanner />}
          <HelpPanel />
          <ViewModeSwitch />
          <ErrorBanner />
          {status === "loading" && (
            <div className="world-status" data-testid="world-loading">
              Cargando Pereira…
            </div>
          )}
          {status === "error" && (
            <div className="world-status world-status-error" data-testid="world-error">
              No se pudieron cargar los datos de la ciudad. {worldError}
            </div>
          )}
          {viewMode === "drive" ? (
            <DriveHud />
          ) : viewMode === "walk" ? (
            <div className="walk-hint" data-testid="walk-hint">
              Clic en el suelo para avanzar · Arrastra para mirar · WASD · Esc para salir
            </div>
          ) : (
            <ToolHint />
          )}
          {collisionDebug && <CollisionDebugLegend />}
          {metadata.attribution && (
            <div className="attribution" data-testid="attribution">
              {metadata.attribution}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
