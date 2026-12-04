# Encargo VIADUCTO-2 — Geometría y fidelidad del Viaducto César Gaviria Trujillo

**Agente recomendado:** Codex (geometría vial y terreno) · **Tamaño:** L · **Revisor:** Claude Code · **Fecha:** 16/11/2026
**Depende de:** ninguna tarjeta de código. Puede ir antes o después de ZONAS-0, porque sus archivos no se cruzan. La entrada de zona (sección 5.6) se añade solo si ZONAS-0 ya está integrada.
**Lectura obligatoria:** `AGENTS.md`, `handoffs/STATE.md`, `docs/roadmap/PROTOCOLO-AGENTES.md`, `docs/GUIA-VISUAL-PEREIRA-2050.md`, `handoffs/2026-11-11-codex-fidelidad-viaducto.md`, `handoffs/2026-11-11-AG-VIADUCTO-1-resumen.md`.

## 1. Punto de partida (no borrar)

Ya está hecho y debe conservarse:
- Torres de concreto con silueta de diamante, vigas rojas y protecciones claras según dos fotografías de Wikimedia Commons (2006 y 2017).
- Accesos suavizados con un perfil por aproximación y cortes que solo se desvanecen en el estribo. Pendientes medidas en el modelo: Ferrocarril +5,97 %, Megabús −5,86 %, Simón Bolívar −11,00 %. Cero celdas cambiadas a más de 140 m de cada estribo.
- 14 uniones verificadas; ramas de Megabús `jct_osm_5163974124` y `jct_osm_5163974130`.
- Atributos OSM `oneway`, `lanes` y `access/bus/psv` del viaducto expuestos en el inspector (`src/domain/geometry/viaduct.ts:18`).
- Caminar desde el andén exterior (`VIADUCT_WALKWAY = road_osm_695507493`).
- Pruebas `tests/unit/domain/geometry/viaduct.test.ts`, `tests/unit/domain/terrainConditioning.test.ts` y `tests/e2e/viaduct-visual.spec.ts`.
- Evidencia en `docs/evidence/G1/AG-VIADUCTO-1/`, `VIADUCTO-FIDELIDAD/` y `VIADUCTO-CORRIDOR/`.

## 2. Problemas a resolver

1. **Desniveles:** la pendiente de Simón Bolívar (−11 %) y las discontinuidades D1–D4 catalogadas en AG-VIADUCTO-1 §2.2.
2. **Accesos:** rampa de salida `road_osm_76650395`, cruce peatonal a nivel `road_osm_552000965` + `road_osm_1057225861`, unión de las ramas de Megabús con la red.
3. **Geometría del puente:** perfil del tablero, número y posición de tirantes, altura y separación de las torres frente a referencias verificadas.
4. **Conexión con vías existentes:** sin saltos de cota ni huecos entre tablero, rampas y calles; las uniones siguen siendo nodos compartidos.
5. **Materiales y colores:** el puente usa hoy `meshLambertMaterial` con colores fijos (`src/scene/RoadsLayer.tsx:13-14,26,136,183,188`). Pasarlo a la biblioteca PBR (`Concrete_`, `Metal_` rojo, `Paint_` claro) para que reciba la misma luz que la plaza.

## 3. Investigación necesaria (antes de tocar código)

- Reunir al menos **tres fuentes verificables** de dimensiones del viaducto: longitud total, luz principal, altura de torres sobre el tablero, ancho del tablero y número de tirantes por torre. Fuentes aceptables: publicaciones técnicas o de ingeniería, documentos públicos de la Alcaldía de Pereira, del Área Metropolitana Centro Occidente o de Invías, y artículos con referencias. Una enciclopedia sirve como punto de partida, no como única fuente.
- Fotografías con licencia libre o enlazadas, nunca copiadas, para color y forma: ya hay dos en Wikimedia Commons. Añadir una de los accesos si existe.
- Registrar todo en `docs/evidence/G1/VIADUCTO-2/REFERENCIAS.md`: dato, valor, fuente, fecha de consulta y nivel (observado, derivado o estimado). Si dos fuentes discrepan, se anotan las dos y se elige con motivo.
- No afirmar precisión: el informe dice «aproximación basada en…».

## 4. Archivos autorizados

- `src/domain/geometry/bridges.ts`, `src/domain/geometry/viaduct.ts`, `src/domain/geometry/roadMesh.ts`
- `src/domain/terrainConditioning.ts`
- `src/scene/RoadsLayer.tsx` (solo `BridgeStructures`, `PylonLeg` y sus constantes)
- `src/scene/geometry/viaduct/**` (nuevo, si hace falta geometría del puente fuera de `RoadsLayer`)
- `src/domain/walk.ts` (solo si un cambio de tablero rompe el recorrido a pie)
- `tests/unit/domain/geometry/viaduct.test.ts`, `tests/unit/domain/terrainConditioning.test.ts`, `tests/unit/domain/geometry/bridges.test.ts` (nuevo), `tests/e2e/viaduct-visual.spec.ts`
- `docs/evidence/G1/VIADUCTO-2/**`, `docs/LIMITATIONS.md`, `docs/MANUAL_TESTS.md`, `handoffs/<fecha>-VIADUCTO-2-resumen.md`, `handoffs/STATE.md`
- `src/domain/world/zones.ts` (solo añadir la entrada `viaducto`, y solo si ZONAS-0 está integrada)

Prohibido: el esquema (`src/domain/types.ts`), el paquete de datos (`public/data/**`, `scripts/build-pereira-data.ts`), `src/ui/**` y cualquier otra zona.

## 5. Contrato

1. Todo sigue derivándose de las vías y uniones: mover un nodo del viaducto regenera tablero, apoyos, torres y tirantes.
2. Las torres y tirantes se calculan en `viaductStructure` a partir de parámetros nombrados, con su fuente en un comentario. Ningún número suelto en la escena.
3. Pendiente máxima del terreno acondicionado en las aproximaciones: **≤ 8 %** donde la fuente no indique otra cosa; si el terreno real lo impide, documentarlo y no inventar.
4. Holgura mínima de 1,5 m entre tablero y terreno fuera de los estribos (hoy se midieron 1,66 m como mínimo; no empeorar).
5. Materiales con nombre `Kind_RRGGBB` mediante `surfaceMaterial` o `groupMaterial`. Los tirantes pueden seguir siendo líneas si el A/B lo justifica; si no, tubos fusionados.
6. Si ZONAS-0 está integrada: entrada `viaducto` en `ZONES` con `centre: { kind: "point" }` (media de nodos de `viaductRoads`, citado), radios propios y `streetLife` solo de calles.

## 6. Pruebas (primero, vistas en rojo)

- Pendientes máximas por aproximación con el nuevo umbral (incluye Simón Bolívar).
- Holgura tablero–terreno ≥ 1,5 m en muestras cada 5 m fuera de los estribos.
- Continuidad: diferencia de cota ≤ 0,05 m en cada una de las 14 uniones, y en las dos de Megabús.
- Parámetros del puente: número de torres, tirantes por torre y altura sobre el tablero coinciden con `REFERENCIAS.md`.
- Regresión: mover un nodo del viaducto y deshacer deja tablero y estructuras idénticos (patrón de AG-VIADUCTO-1 §4).
- Las pruebas existentes del viaducto siguen pasando sin debilitarse.

## 7. Hecho si

- Lista común de terminado; E2E en verde y capturas versionadas restauradas.
- Antes y después desde las cámaras de `VIADUCTO-FIDELIDAD` (vista, lateral `(692, 29, -277)`, andén) y de AG-VIADUCTO-1, compuestas como en UNITY-PORT-1.
- A/B alternado de tres rondas en la vista general del viaducto; p95 dentro del presupuesto.
- `REFERENCIAS.md` completo; limitaciones actualizadas.
- Fila en `docs/MANUAL_TESTS.md` pendiente de revisión del usuario.

## 8. Prompt para pegar

```text
Proyecto Pereira 3D. Eres Codex, implementador de VIADUCTO-2.
Lee handoffs/STATE.md (si el turno no es codex o el lote no es VIADUCTO-2, detente), AGENTS.md, docs/roadmap/PROTOCOLO-AGENTES.md, docs/GUIA-VISUAL-PEREIRA-2050.md, handoffs/2026-11-11-codex-fidelidad-viaducto.md, handoffs/2026-11-11-AG-VIADUCTO-1-resumen.md y handoffs/2026-11-16-VIADUCTO-2-encargo.md.
Primero la investigación de la sección 3 en docs/evidence/G1/VIADUCTO-2/REFERENCIAS.md; luego las pruebas en rojo; luego el código, solo en los archivos de la sección 4.
No borres el trabajo previo del viaducto. No cambies el esquema ni los datos. No afirmes precisión. Restaura docs/evidence tras las E2E. Termina con resumen, evidencia y STATE.md con Turno activo = Claude Code.
```
