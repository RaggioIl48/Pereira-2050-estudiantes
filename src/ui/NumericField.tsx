import React, { useState, useEffect, useRef } from "react";

export interface NumericFieldProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  errorMessagePrefix?: "Rango permitido" | "Límite";
  canonicalize?: (num: number) => number;
  formatCanonical?: (num: number) => string;
  onCommit: (val: number) => void;
  testId: string;
  errorTestId?: string;
  children?: React.ReactNode;
}

export const NumericField: React.FC<NumericFieldProps> = ({
  id,
  label,
  value,
  min,
  max,
  errorMessagePrefix = "Rango permitido",
  canonicalize,
  formatCanonical,
  onCommit,
  testId,
  errorTestId,
  children,
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // When value changes externally, update if not dirty
  useEffect(() => {
    if (draft === null) {
      setError(null);
    }
  }, [value, draft]);

  const defaultCanonicalFormat = (n: number) => {
    const canon = canonicalize ? canonicalize(n) : n;
    return canon.toString();
  };

  const getCanonicalString = (n: number) => {
    return formatCanonical ? formatCanonical(n) : defaultCanonicalFormat(n);
  };

  const displayValue = draft !== null ? draft : getCanonicalString(value);

  const validateInput = (
    text: string
  ): { valid: boolean; num?: number; errorMsg?: string } => {
    const trimmed = text.trim();
    if (trimmed === "") {
      return { valid: false, errorMsg: "Debe ser un número válido" };
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      return { valid: false, errorMsg: "Debe ser un número válido" };
    }
    if (min !== undefined && max !== undefined) {
      if (num < min || num > max) {
        return {
          valid: false,
          errorMsg: `${errorMessagePrefix}: ${min} a ${max} m`,
        };
      }
    }
    return { valid: true, num };
  };

  const draftRef = useRef(draft);
  draftRef.current = draft;
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const valueRef = useRef(value);
  valueRef.current = value;
  const canonicalizeRef = useRef(canonicalize);
  canonicalizeRef.current = canonicalize;
  const validateInputRef = useRef(validateInput);
  validateInputRef.current = validateInput;

  // A-1: A pending valid draft commits on unmount; invalid discards
  useEffect(() => {
    return () => {
      const pendingDraft = draftRef.current;
      if (pendingDraft !== null) {
        const result = validateInputRef.current(pendingDraft);
        if (result.valid && result.num !== undefined) {
          const canonicalNum = canonicalizeRef.current
            ? canonicalizeRef.current(result.num)
            : result.num;
          const currentCanonical = canonicalizeRef.current
            ? canonicalizeRef.current(valueRef.current)
            : valueRef.current;
          if (canonicalNum !== currentCanonical) {
            onCommitRef.current(result.num);
          }
        }
      }
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setDraft(text);
    const result = validateInput(text);
    if (!result.valid) {
      setError(result.errorMsg || "Valor inválido");
    } else {
      setError(null);
    }
  };

  const commitDraft = () => {
    if (draft === null) return;
    const result = validateInput(draft);
    if (result.valid && result.num !== undefined) {
      const canonicalNum = canonicalize ? canonicalize(result.num) : result.num;
      const currentCanonical = canonicalize ? canonicalize(value) : value;

      // P-3: Only dispatch if different from model value
      if (canonicalNum !== currentCanonical) {
        onCommit(result.num);
      }
      setDraft(null);
      setError(null);
    }
  };

  const handleBlur = () => {
    if (draft === null) return;
    const result = validateInput(draft);
    if (result.valid && result.num !== undefined) {
      commitDraft();
    } else {
      // P-2: blur with invalid draft discards without dispatching and clears error
      setDraft(null);
      setError(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitDraft();
      return;
    }

    if (e.key === "Escape") {
      if (draft !== null) {
        // P-1: Escape with draft discards draft without deselecting and without committing
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        setDraft(null);
        setError(null);
      }
      // If draft === null, let event bubble so SceneCanvas can deselect (P-1 bis)
    }
  };

  const isDirty = draft !== null;
  const errorId = `${id}-error`;

  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      <div className={children ? "input-with-buttons" : undefined}>
        <input
          id={id}
          type="text"
          value={displayValue}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          className={error ? "input-error" : ""}
          data-testid={testId}
          data-dirty={isDirty ? "true" : undefined}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
        />
        {children}
      </div>
      {error && (
        <span
          id={errorId}
          className="error-text"
          data-testid={errorTestId || `error-${id}`}
        >
          {error}
        </span>
      )}
    </div>
  );
};
