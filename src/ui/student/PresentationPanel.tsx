import React from "react";
import { proposalInfoOf } from "../../domain/proposal";
import { useProjectStore } from "../../state/projectStore";
import { showProposalCity, useProposalStore } from "../../state/proposalStore";
import { CompareToggle } from "./CompareToggle";

/** The view for showing a project to the class: who made it, the problem, the solution and the before/after switch. */
export const PresentationPanel: React.FC<{ onNewProposal: () => void }> = ({ onNewProposal }) => {
  const heldInfo = useProposalStore((s) => (s.held ? proposalInfoOf(s.held) : undefined));
  const shownInfo = useProjectStore((s) => proposalInfoOf(s.project));
  const info = heldInfo ?? shownInfo;
  const setPresenting = useProposalStore((s) => s.setPresenting);

  const leave = () => {
    showProposalCity();
    setPresenting(false);
  };

  return (
    <aside className="student-card presentation-card" data-testid="presentation-panel" aria-label="Presentación de la propuesta">
      {info ? (
        <>
          <div>
            <p className="presentation-kicker" data-testid="presentation-group">
              {info.groupName} · {info.sector}
            </p>
            <h2 className="presentation-title" data-testid="presentation-title">{info.title}</h2>
          </div>
          <section>
            <h3 className="student-section-title">El problema</h3>
            <p className="presentation-text" data-testid="presentation-problem">{info.problem}</p>
          </section>
          <section>
            <h3 className="student-section-title">Nuestra solución</h3>
            <p className="presentation-text" data-testid="presentation-solution">{info.solution}</p>
          </section>
        </>
      ) : (
        <div className="student-note" data-testid="presentation-empty">
          <p>Esta ciudad todavía no tiene la descripción de una propuesta (grupo, problema y solución).</p>
          <button type="button" className="student-secondary" data-testid="presentation-new" onClick={onNewProposal}>
            Crear la descripción
          </button>
        </div>
      )}
      <section>
        <h3 className="student-section-title">Compara antes y después</h3>
        <CompareToggle />
        <p className="student-hint">La cámara no se mueve: usa el ratón para recorrer la ciudad y vuelve a alternar.</p>
      </section>
      <button type="button" className="student-primary" data-testid="presentation-exit" onClick={leave}>
        Volver al editor
      </button>
    </aside>
  );
};
