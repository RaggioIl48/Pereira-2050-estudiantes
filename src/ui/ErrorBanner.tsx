import React from "react";
import { useEditorStore } from "../state/editorStore";

export const ErrorBanner: React.FC = () => {
  const errors = useEditorStore((s) => s.importErrors);
  const setErrors = useEditorStore((s) => s.setImportErrors);

  if (errors.length === 0) return null;

  const visibleErrors = errors.slice(0, 10);
  const remainingCount = errors.length - visibleErrors.length;

  return (
    <div className="error-banner" data-testid="error-banner">
      <div className="error-banner-header">
        <strong>Error al importar o cargar proyecto:</strong>
        <button
          type="button"
          className="error-banner-close"
          data-testid="close-error-banner"
          onClick={() => setErrors([])}
          title="Cerrar aviso"
        >
          ×
        </button>
      </div>
      <ul className="error-banner-list">
        {visibleErrors.map((err, i) => (
          <li key={i}>{err}</li>
        ))}
      </ul>
      {remainingCount > 0 && (
        <p className="error-banner-more">…y {remainingCount} más</p>
      )}
    </div>
  );
};
