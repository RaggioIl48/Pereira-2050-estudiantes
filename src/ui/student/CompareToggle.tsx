import React from "react";
import { showProposalCity, showReferenceCity, useProposalStore } from "../../state/proposalStore";

/**
 * Switches between the reference city and the group's proposal without moving the camera: the same view,
 * two cities. The pressed button always says which one is on screen.
 */
export const CompareToggle: React.FC = () => {
  const view = useProposalStore((s) => s.view);
  return (
    <div className="compare-toggle" role="group" aria-label="Qué ciudad quieres ver" data-testid="compare-toggle">
      <button
        type="button"
        className="compare-option"
        data-testid="compare-reference"
        aria-pressed={view === "reference"}
        onClick={showReferenceCity}
      >
        Antes
        <span>Ciudad de referencia</span>
      </button>
      <button
        type="button"
        className="compare-option"
        data-testid="compare-proposal"
        aria-pressed={view === "proposal"}
        onClick={showProposalCity}
      >
        Después
        <span>Mi propuesta</span>
      </button>
    </div>
  );
};
