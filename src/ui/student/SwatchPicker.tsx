import React, { useMemo } from "react";
import { labelPalette, swatchColor, type AppearanceControl } from "../../domain/studentAppearance";

interface SwatchPickerProps {
  title: string;
  control: AppearanceControl;
  /** Offer "Automático" (volumes only): the building shows the look derived from its type. */
  allowAutomatic: boolean;
  onPick: (material: string | null) => void;
  testId: string;
}

/**
 * Row of colour squares with plain names. Choosing one applies at once, so the student sees the building
 * change in the 3D view; the name of the current choice is always written below.
 */
export const SwatchPicker: React.FC<SwatchPickerProps> = ({ title, control, allowAutomatic, onPick, testId }) => {
  const labels = useMemo(() => labelPalette(control.options), [control.options]);
  const current = control.active ? labels.get(control.active) ?? "Elegido" : "Automático";
  return (
    <div className="student-section" data-testid={testId}>
      <h4 className="student-section-title">{title}</h4>
      <div className="swatch-row" role="group" aria-label={title}>
        {allowAutomatic && (
          <button
            type="button"
            className="swatch swatch-auto"
            aria-label="Automático"
            title="Automático: el color que le corresponde por el tipo de edificio"
            aria-pressed={control.active === undefined}
            onClick={() => onPick(null)}
          >
            A
          </button>
        )}
        {control.options.map((material) => (
          <button
            key={material}
            type="button"
            className="swatch"
            style={{ backgroundColor: swatchColor(material) }}
            aria-label={labels.get(material)}
            title={labels.get(material)}
            aria-pressed={control.active === material}
            data-material={material}
            onClick={() => onPick(material)}
          />
        ))}
      </div>
      <p className="student-current">
        Ahora: <strong>{current}</strong>
      </p>
    </div>
  );
};
