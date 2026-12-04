import React from "react";
import { SOLID_COLORS, SURFACE_COLORS } from "../domain/collision/debugView";
import { useCollisionStore } from "../state/collisionStore";

const css = ([r, g, b]: readonly number[]) => `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;

const SOLID_LABELS: Record<keyof typeof SOLID_COLORS, string> = {
  building: "Edificio",
  parapet: "Parapeto",
  pier: "Pila",
  deck: "Tablero (techo)",
  structure: "Estructura GLB",
};
const SURFACE_LABELS: Record<keyof typeof SURFACE_COLORS, string> = {
  deck: "Tablero de puente",
  street: "Calzada",
  sidewalk: "Andén",
  terrain: "Terreno",
};

/** Legend of the collision debug view (`?debug=collision`, development only). */
export const CollisionDebugLegend: React.FC = () => {
  const debug = useCollisionStore((s) => s.debug);
  const probe = useCollisionStore((s) => s.probe);
  const sync = useCollisionStore((s) => s.lastSync);
  const stats = useCollisionStore((s) => s.index).stats();
  const swatch = (color: readonly number[], label: string, count?: number) => (
    <li key={label}><span className="collision-debug-swatch" style={{ background: css(color) }} />{label}{count !== undefined ? ` · ${count}` : ""}</li>
  );
  return (
    <div className="collision-debug-legend" data-testid="collision-debug-legend">
      <strong>Depuración de colisiones</strong>
      <ul>
        {(Object.keys(SOLID_COLORS) as (keyof typeof SOLID_COLORS)[]).map((k) => swatch(SOLID_COLORS[k], SOLID_LABELS[k], debug?.solids[k]))}
        {(Object.keys(SURFACE_COLORS) as (keyof typeof SURFACE_COLORS)[]).map((k) => swatch(SURFACE_COLORS[k], SURFACE_LABELS[k]))}
        {swatch([0.2, 1, 0.3], "Límite de nivel (borde de tablero)")}
        {swatch([1, 0, 0], "Discontinuidad > bordillo", debug?.discontinuities)}
        {swatch([1, 0, 1], "Superficies solapadas · conexiones del grafo a distinta altura", (debug?.overlaps ?? 0) + (debug?.graphConflicts ?? 0))}
        {swatch([1, 1, 0], "Contacto y normal", probe?.contacts.length)}
      </ul>
      <div data-testid="collision-debug-stats">
        Obstáculos: {stats.obstacles} · consultas: {stats.queries}
        {probe ? ` · subpasos/fotograma: ${probe.substeps}` : ""}
        {probe?.support ? ` · apoyo: ${SURFACE_LABELS[probe.support.kind]}${probe.support.roadId ? ` (${probe.support.roadId})` : ""}` : ""}
        {sync ? ` · última sincronización: ${sync.ms.toFixed(1)} ms` : ""}
        {debug?.sectors ? ` · sectores dibujados ${debug.sectors.visible}, ocultos ${debug.sectors.hidden} (no afectan a las colisiones)` : ""}
      </div>
    </div>
  );
};
