import React from "react";
import { useProjectStore } from "../../state/projectStore";
import { useProposalStore } from "../../state/proposalStore";

/** A label over the 3D view that says which city it shows. Visible while comparing or presenting. */
export const ViewBanner: React.FC = () => {
  const view = useProposalStore((s) => s.view);
  const presenting = useProposalStore((s) => s.presenting);
  // On the proposal view the project store holds the proposal itself.
  const info = useProjectStore((s) => s.project.metadata.proposal);
  if (view === "reference") {
    return (
      <div className="view-banner before" role="status" data-testid="view-banner" data-view="reference">
        ANTES · Ciudad de referencia
      </div>
    );
  }
  if (!presenting) return null;
  return (
    <div className="view-banner after" role="status" data-testid="view-banner" data-view="proposal">
      DESPUÉS · {info ? `Propuesta de ${info.groupName}` : "Mi propuesta"}
    </div>
  );
};
