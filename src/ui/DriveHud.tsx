import React from "react";
import { DRIVE_CAMERA_LABELS } from "../domain/driving";
import { useDriveStore } from "../state/driveStore";

/** Driving dashboard (4D): speed, vehicle camera and controls. */
export const DriveHud: React.FC = () => {
  const speed = useDriveStore((s) => s.speedKmh);
  const camera = useDriveStore((s) => s.camera);
  return (
    <div className="walk-hint drive-hud" data-testid="drive-hud">
      <strong data-testid="drive-speed">{speed} km/h</strong> · Cámara: <span data-testid="drive-camera">{DRIVE_CAMERA_LABELS[camera]}</span>
      {" "}· W/S acelerar y frenar · A/D girar · Espacio freno · C cambiar cámara · Esc salir
    </div>
  );
};
