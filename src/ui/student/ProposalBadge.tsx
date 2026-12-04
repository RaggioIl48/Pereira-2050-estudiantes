import React from "react";
import { useProposalStatus, useProposalStore } from "../../state/proposalStore";
import { useProjectStore } from "../../state/projectStore";

/** Says which city is on screen: the reference city as delivered, or the student's own proposal. */
export const ProposalBadge: React.FC = () => {
  const status = useProposalStatus();
  const view = useProposalStore((s) => s.view);
  const title = useProjectStore((s) => s.project.metadata.proposal?.title);
  if (view === "reference") {
    return (
      <div className="proposal-badge reference comparing" data-testid="proposal-badge" data-status="reference" data-view="reference">
        <strong>Ciudad de referencia</strong>
        <span>Estás viendo Pereira como está hoy. Aquí no se puede editar; tu propuesta está a salvo.</span>
      </div>
    );
  }
  return status === "proposal" ? (
    <div className="proposal-badge proposal" data-testid="proposal-badge" data-status="proposal" data-view="proposal">
      <strong>Mi propuesta para Pereira 2050</strong>
      <span>
        {title ? `«${title}». ` : ""}Tus cambios se guardan en este navegador. La ciudad de referencia no se modifica.
      </span>
    </div>
  ) : (
    <div className="proposal-badge reference" data-testid="proposal-badge" data-status="reference" data-view="proposal">
      <strong>Ciudad de referencia</strong>
      <span>Así es Pereira hoy según los datos abiertos. Al editar empieza tu propuesta.</span>
    </div>
  );
};
