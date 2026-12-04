import React, { useState } from "react";
import { PROPOSAL_FIELD_MAX } from "../../domain/constants";
import {
  EMPTY_DRAFT,
  OTHER_SECTOR,
  PROPOSAL_SECTORS,
  locateSector,
  validateDraft,
  type ProposalDraft,
  type ProposalField,
} from "../../domain/proposal";
import { useEditorStore } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { startNewProposal, useProposalStatus, useProposalStore } from "../../state/proposalStore";
import { saveProposalNow } from "../projectFiles";

interface Props {
  onClose: () => void;
}

/** "Nueva propuesta para Pereira 2050": the five things a group says before it starts changing the city. */
export const NewProposalDialog: React.FC<Props> = ({ onClose }) => {
  const [draft, setDraft] = useState<ProposalDraft>(EMPTY_DRAFT);
  const [otherSector, setOtherSector] = useState("");
  const [sectorChoice, setSectorChoice] = useState("");
  const [errors, setErrors] = useState<Partial<Record<ProposalField, string>>>({});
  const [busy, setBusy] = useState(false);
  const [saveWarning, setSaveWarning] = useState("");
  const status = useProposalStatus();
  const hasProposalInfo = useProjectStore((s) => Boolean(s.project.metadata.proposal));

  const set = (field: ProposalField, value: string) => setDraft((d) => ({ ...d, [field]: value }));

  const chooseSector = (choice: string) => {
    setSectorChoice(choice);
    set("sector", choice === OTHER_SECTOR ? otherSector : choice);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (status === "proposal" || hasProposalInfo) {
      const ok = window.confirm(
        "Ya tienes una propuesta en este navegador. Si empiezas una nueva, la anterior se reemplaza. " +
          "Si no descargaste una copia, se perderá. ¿Quieres continuar?"
      );
      if (!ok) return;
    }
    setBusy(true);
    const project = startNewProposal(draft);
    const result = await saveProposalNow();
    if (result.ok) useProposalStore.getState().markSaved(result.at);
    else setSaveWarning(result.message);
    const target = locateSector(project, draft.sector);
    if (target) useEditorStore.getState().goToPlace(target.x, target.z, target.placeId);
    setBusy(false);
    if (result.ok || window.location.search.includes("demo")) onClose();
  };

  const field = (name: ProposalField, label: string, hint: string, multiline = false) => (
    <label className="proposal-field">
      <span className="proposal-label">{label}</span>
      {multiline ? (
        <textarea
          data-testid={`proposal-${name}`}
          value={draft[name]}
          rows={3}
          maxLength={PROPOSAL_FIELD_MAX[name]}
          placeholder={hint}
          aria-invalid={Boolean(errors[name])}
          onChange={(e) => set(name, e.target.value)}
        />
      ) : (
        <input
          data-testid={`proposal-${name}`}
          type="text"
          value={draft[name]}
          maxLength={PROPOSAL_FIELD_MAX[name]}
          placeholder={hint}
          aria-invalid={Boolean(errors[name])}
          onChange={(e) => set(name, e.target.value)}
        />
      )}
      {errors[name] && (
        <span className="student-error" role="alert" data-testid={`proposal-error-${name}`}>
          {errors[name]}
        </span>
      )}
    </label>
  );

  return (
    <div className="proposal-overlay" role="presentation">
      <form
        className="proposal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="proposal-dialog-title"
        data-testid="new-proposal-dialog"
        onSubmit={(e) => void submit(e)}
        noValidate
      >
        <h2 id="proposal-dialog-title" className="student-card-title">Nueva propuesta para Pereira 2050</h2>
        <p className="student-card-sub">
          Cuéntanos qué problema de Pereira quieres resolver. Empiezas desde la ciudad de referencia, que no se modifica.
        </p>

        {field("groupName", "Nombre del grupo", "Por ejemplo: Los Guayacanes")}

        <label className="proposal-field">
          <span className="proposal-label">Sector donde vas a intervenir</span>
          <select
            data-testid="proposal-sector"
            value={sectorChoice}
            aria-invalid={Boolean(errors.sector)}
            onChange={(e) => chooseSector(e.target.value)}
          >
            <option value="">Elige un sector…</option>
            {PROPOSAL_SECTORS.map((sector) => (
              <option key={sector.id} value={sector.label}>
                {sector.label}
              </option>
            ))}
            <option value={OTHER_SECTOR}>Otro sector…</option>
          </select>
          {sectorChoice === OTHER_SECTOR && (
            <input
              data-testid="proposal-sector-other"
              type="text"
              value={otherSector}
              maxLength={PROPOSAL_FIELD_MAX.sector}
              placeholder="Escribe el nombre del sector"
              onChange={(e) => {
                setOtherSector(e.target.value);
                set("sector", e.target.value);
              }}
            />
          )}
          {errors.sector && (
            <span className="student-error" role="alert" data-testid="proposal-error-sector">
              {errors.sector}
            </span>
          )}
        </label>

        {field("title", "Título de la propuesta", "Por ejemplo: Una estación más verde")}
        {field("problem", "Problema que quieres resolver", "¿Qué pasa hoy en ese lugar y a quién afecta?", true)}
        {field("solution", "Tu solución en pocas palabras", "¿Qué vas a cambiar en la ciudad para el año 2050?", true)}

        {saveWarning && (
          <p className="student-error" role="alert" data-testid="proposal-save-warning">
            {saveWarning}
          </p>
        )}

        <div className="student-undo-row">
          <button type="button" className="student-secondary" data-testid="proposal-cancel" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="student-save" data-testid="proposal-create" disabled={busy}>
            {busy ? "Creando…" : "Crear mi propuesta"}
          </button>
        </div>
      </form>
    </div>
  );
};
