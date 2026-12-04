import React, { useEffect } from "react";
import { useEditorStore } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { useProposalStore } from "../../state/proposalStore";
import { NewProposalDialog } from "./NewProposalDialog";
import { PresentationPanel } from "./PresentationPanel";
import { StudentBuildingCard } from "./StudentBuildingCard";
import { StudentRoadCard } from "./StudentRoadCard";
import { StudentToolbar } from "./StudentToolbar";
import { TreePicker } from "./TreePicker";

const NOTICE_MS = 5000;

/** Plain-language message that fades after a few seconds ("Este edificio no se puede demoler"). */
const StudentNotice: React.FC = () => {
  const notice = useEditorStore((s) => s.notice);
  const setNotice = useEditorStore((s) => s.setNotice);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);
  return notice ? (
    <div className="student-notice" role="status" data-testid="student-notice">
      {notice}
    </div>
  ) : null;
};

/** Choice of tree while the planting tool is active; it takes the place of the building card. */
const StudentTreeCard: React.FC = () => (
  <aside className="student-card" data-testid="student-tree-card" aria-label="Plantar árboles">
    <h3 className="student-card-title">Plantar árboles</h3>
    <p className="student-card-sub">Elige un árbol y haz clic en el suelo. Puedes plantar todos los que quieras.</p>
    <TreePicker />
    <p className="student-hint">
      Al mover el cursor verás el árbol: con círculo verde puedes plantarlo; con círculo rojo no, y te decimos por qué.
    </p>
  </aside>
);

/** The guided editor: toolbar on the left; on the right the card of what is being worked on. */
export const StudentEditor: React.FC = () => {
  const presenting = useProposalStore((s) => s.presenting);
  const newProposalOpen = useProposalStore((s) => s.newProposalOpen);
  const setNewProposalOpen = useProposalStore((s) => s.setNewProposalOpen);
  const selection = useEditorStore((s) => s.selection);
  const planting = useEditorStore((s) => s.editMode && s.activeTool === "plantTree");
  const building = useProjectStore((s) =>
    selection?.kind === "building" ? s.project.buildings.find((b) => b.id === selection.id) : undefined
  );
  const roadId = selection?.kind === "road" ? selection.id : selection?.kind === "roadNode" ? selection.roadId : null;
  const road = useProjectStore((s) => (roadId ? s.project.roads.find((r) => r.id === roadId) : undefined));
  return (
    <>
      {presenting ? (
        <PresentationPanel onNewProposal={() => setNewProposalOpen(true)} />
      ) : (
        <>
          <StudentToolbar />
          {planting ? <StudentTreeCard /> : building ? <StudentBuildingCard building={building} /> : road && <StudentRoadCard road={road} />}
        </>
      )}
      <StudentNotice />
      {newProposalOpen && <NewProposalDialog onClose={() => setNewProposalOpen(false)} />}
    </>
  );
};
