import React, { useState } from "react";
import { useProjectStore } from "../state/projectStore";

export const HelpPanel: React.FC = () => {
  const [collapsed, setCollapsed] = useState(true);
  const disclaimer = useProjectStore((s) => s.project.metadata.disclaimer);

  return (
    <div className={`help-panel ${collapsed ? "collapsed" : ""}`} data-testid="help-panel">
      <div className="help-header" onClick={() => setCollapsed(!collapsed)}>
        <span className="help-title">ℹ️ Ayuda & Controles</span>
        <button
          type="button"
          className="btn-toggle"
          aria-label={collapsed ? "Expandir ayuda" : "Minimizar ayuda"}
        >
          {collapsed ? "+" : "−"}
        </button>
      </div>

      {!collapsed && (
        <div className="help-content">
          <div className="help-disclaimer">{disclaimer}</div>
          <ul className="help-shortcuts">
            <li><strong>Vehículos:</strong> Herramientas → Vistas → Vehículos de prueba muestra los modelos estacionarios dentro de esta misma ciudad. Todavía no simulan rutas ni horarios.</li>
            <li>
              <strong>Herramientas:</strong> <code>1</code> Seleccionar, <code>2</code> Crear edificio,{" "}
              <code>3</code> Carretera, <code>4</code> Demoler. <code>Esc</code> o clic derecho vuelven a Seleccionar.
            </li>
            <li>
              <strong>Construir:</strong> Con herramienta Edificio (<code>2</code>), el fantasma sigue al cursor.{" "}
              <code>R</code> / <code>Shift+R</code> lo rotan ±15°. Clic coloca sin salir de la herramienta.
            </li>
            <li>
              <strong>Demoler:</strong> Con herramienta Demoler (<code>4</code>), el edificio bajo el cursor se resalta en rojo. Clic lo elimina.
            </li>
            <li>
              <strong>Navegar:</strong> Clic izquierdo + arrastrar en vacío para orbitar; clic
              derecho para desplazar; rueda para zoom.
            </li>
            <li>
              <strong>Seleccionar:</strong> Clic en un edificio o en la lista lateral.{" "}
              <code>Esc</code> o clic en suelo para deseleccionar.
            </li>
            <li>
              <strong>Mover:</strong> Arrastrar un edificio seleccionado sobre el plano del suelo.
            </li>
            <li>
              <strong>Rotar seleccionado:</strong> Panel de propiedades, botones <code>±15°</code>, o teclas{" "}
              <code>R</code> / <code>Shift+R</code>.
            </li>
            <li>
              <strong>Dimensiones:</strong> Modificar anchura, profundidad y altura en el panel
              lateral.
            </li>
            <li>
              <strong>Edificios:</strong> <code>Ctrl+D</code> duplica, <code>Supr</code> elimina.
              Mantén <code>Shift</code> al arrastrar para mover sin ajuste a rejilla.
            </li>
            <li>
              <strong>Carreteras:</strong> Tecla <code>3</code>, clic en cada punto; al llegar a otra vía se
              conecta sola. Doble clic o <code>Enter</code> termina. Selecciona una carretera para mover sus
              nodos o editar tipo, anchura y puente en el panel.
            </li>
            <li>
              <strong>Deshacer:</strong> Botones en la caja o <code>Ctrl+Z</code>; rehacer: <code>Ctrl+Y</code>.
            </li>
            <li>
              <strong>Cámaras:</strong> barra superior o <code>Shift+1</code> orbital, <code>Shift+2</code> cenital,{" "}
              <code>Shift+3</code> peatonal, <code>Shift+4</code> conducir. Cada vista se abre donde mirabas.
            </li>
            <li>
              <strong>Conducir:</strong> <code>W</code>/<code>S</code> acelerar y frenar, <code>A</code>/<code>D</code> girar,{" "}
              <code>Espacio</code> freno, <code>C</code> cámara de persecución, cabina o aérea, <code>Esc</code> salir.
            </li>
            <li>
              <strong>Tráfico:</strong> botón Tráfico de la barra superior: vehículos autónomos alrededor del punto que miras.
            </li>
            <li>
              <strong>Apariencia:</strong> en Editar, el panel del edificio cambia su modelo modular, variante y materiales.
            </li>
            <li>
              <strong>3D libre:</strong> <code>WASD</code> para recorrer el mapa, <code>Shift</code> para avanzar más rápido.
              Arrastra con el ratón para orbitar y usa la rueda para acercarte.
            </li>
            <li>
              <strong>Caminar:</strong> Clic en el suelo para avanzar, arrastrar para mirar,{" "}
              <code>WASD</code> para moverte, <code>Shift</code> para correr, <code>Esc</code> para
              salir.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
