import React, { useState } from "react";
import { Toolbox, TOOLBOX_PANEL_ID } from "./Toolbox";

export const TOOLBOX_OPEN_KEY = "pereira3d.toolbox.open";

function readOpen(): boolean {
  try {
    return window.localStorage.getItem(TOOLBOX_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function writeOpen(open: boolean): void {
  try {
    window.localStorage.setItem(TOOLBOX_OPEN_KEY, String(open));
  } catch {
    // Storage is optional: the toolbox works the same without it.
  }
}

/** Drop-down toolbox floating over the top-left corner of the canvas. Closed by default. */
export const ToolboxMenu: React.FC = () => {
  const [open, setOpen] = useState<boolean>(readOpen);

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      writeOpen(next);
      return next;
    });
  };

  return (
    <div className="toolbox-menu">
      <button
        type="button"
        className="toolbox-toggle"
        data-testid="toolbox-toggle"
        aria-expanded={open}
        aria-controls={TOOLBOX_PANEL_ID}
        onClick={toggle}
      >
        ☰ Herramientas
      </button>
      {open && <Toolbox />}
    </div>
  );
};
