import React, { useState } from "react";
import { createIndexedDbStore } from "../persistence/autosave";

async function readLegacyArchive(): Promise<string | null> {
  return createIndexedDbStore("pereira3d").get("autosave.v1");
}
function downloadLegacyArchive(raw: string): void {
  const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "pereira-respaldo-centro-anterior.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Historical component name retained for Toolbox compatibility; there is one city now. */
export const MapSelector: React.FC<{
  readArchive?: () => Promise<string | null>;
  downloadArchive?: (raw: string) => void;
}> = ({ readArchive = readLegacyArchive, downloadArchive = downloadLegacyArchive }) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function backup() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const raw = await readArchive();
      if (raw === null) setMessage("No hay un respaldo del centro anterior en este navegador.");
      else { downloadArchive(raw); setMessage("Respaldo descargado. Tu ciudad actual no cambia."); }
    } catch (error) {
      setMessage(`No se pudo leer el respaldo: ${String(error)}`);
    } finally { setBusy(false); }
  }
  return (
    <div data-testid="city-info">
      <p className="field-note-muted">Pereira · ciudad completa</p>
      <p className="field-note-muted">Centro, barrios y aeropuerto en una misma ciudad.</p>
      <button type="button" className="btn-tool" disabled={busy} onClick={backup}>
        Descargar respaldo del centro anterior
      </button>
      {message && <p role="status" className="field-note-muted">{message}</p>}
    </div>
  );
};
