import React, { useEffect, useMemo } from "react";
import { Html } from "@react-three/drei";
import { createVehicleModel, VEHICLE_SPECS } from "./geometry/vehicleGeometry";
import { useWorldStore } from "../state/worldStore";

export const VehiclePreview: React.FC = () => {
  const groundAt = useWorldStore((s) => s.groundAt);

  // Plataforma aislada de exhibición cerca de la plaza pero sin estorbar el paso
  const centerPos = useMemo(() => {
    const x = 35;
    const z = 35;
    const y = groundAt(x, z);
    return { x, y, z };
  }, [groundAt]);

  const vehicles = useMemo(() => {
    const car = createVehicleModel("car");
    car.position.set(centerPos.x - 7, centerPos.y + 0.1, centerPos.z);

    const bus = createVehicleModel("urbanBus");
    bus.position.set(centerPos.x, centerPos.y + 0.1, centerPos.z);

    const articulated = createVehicleModel("articulatedBus");
    articulated.position.set(centerPos.x + 8, centerPos.y + 0.1, centerPos.z);

    return [car, bus, articulated];
  }, [centerPos]);

  useEffect(() => {
    return () => {
      vehicles.forEach((v) => v.dispose());
    };
  }, [vehicles]);

  return (
    <group name="vehicle-preview-presentation">
      {/* Podio / Base de exhibición */}
      <mesh
        position={[centerPos.x, centerPos.y - 0.05, centerPos.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <planeGeometry args={[26, 26]} />
        <meshLambertMaterial color="#262626" />
      </mesh>

      {/* Vehículos 3D estacionarios */}
      {vehicles.map((v, i) => (
        <primitive key={i} object={v} />
      ))}

      {/* Panel informativo accesible y visible junto al podio sin cubrir los vehículos ni la interfaz */}
      <Html
        position={[centerPos.x + 2, centerPos.y - 0.5, centerPos.z + 12]}
        center
        zIndexRange={[10, 0]}
        style={{ pointerEvents: "none" }}
      >
        <div
          data-testid="vehicle-preview-presentation"
          style={{
            background: "rgba(15, 23, 42, 0.92)",
            color: "#f8fafc",
            padding: "8px 14px",
            borderRadius: "8px",
            boxShadow: "0 4px 20px rgba(0,0,0,0.45)",
            display: "flex",
            gap: "12px",
            pointerEvents: "none",
            width: "max-content",
            maxWidth: "680px",
          }}
        >
          <div data-testid="badge-car" style={{ borderRight: "1px solid #334155", paddingRight: "16px" }}>
            <strong style={{ color: "#60a5fa", display: "block" }}>{VEHICLE_SPECS.car.label}</strong>
            <div style={{ fontSize: "12px", color: "#94a3b8" }}>
              Largo: {VEHICLE_SPECS.car.length}m · Ancho: {VEHICLE_SPECS.car.width}m · Alto: {VEHICLE_SPECS.car.height}m
            </div>
          </div>
          <div data-testid="badge-urban-bus" style={{ borderRight: "1px solid #334155", paddingRight: "16px" }}>
            <strong style={{ color: "#34d399", display: "block" }}>{VEHICLE_SPECS.urbanBus.label}</strong>
            <div style={{ fontSize: "12px", color: "#94a3b8" }}>
              Largo: {VEHICLE_SPECS.urbanBus.length}m · Ancho: {VEHICLE_SPECS.urbanBus.width}m · Alto: {VEHICLE_SPECS.urbanBus.height}m
            </div>
            <div style={{ fontSize: "11px", color: "#fcd34d", marginTop: "2px" }}>
              {VEHICLE_SPECS.urbanBus.prototypeNotice}
            </div>
          </div>
          <div data-testid="badge-articulated-bus">
            <strong style={{ color: "#f87171", display: "block" }}>{VEHICLE_SPECS.articulatedBus.label}</strong>
            <div style={{ fontSize: "12px", color: "#94a3b8" }}>
              Largo: {VEHICLE_SPECS.articulatedBus.length}m · Ancho: {VEHICLE_SPECS.articulatedBus.width}m · Alto: {VEHICLE_SPECS.articulatedBus.height}m
            </div>
            <div style={{ fontSize: "11px", color: "#fcd34d", marginTop: "2px" }}>
              {VEHICLE_SPECS.articulatedBus.prototypeNotice}
            </div>
          </div>
        </div>
      </Html>
    </group>
  );
};
