# Plan de ejecución y turnos — Pereira 2050

**Autor:** Claude Code · **Fecha:** 16/11/2026 · **Estado:** propuesta; el usuario aprueba cada cambio de turno en `handoffs/STATE.md`.

## 1. Reparto de responsabilidades

| Agente | Responsable de | No hace |
|---|---|---|
| **Claude Code** | Arquitectura, contratos de tarjetas, dirección de calidad visual, revisión de cada lote, integración de ramas, guía visual | Implementar tarjetas asignadas a otros, salvo bloqueo técnico justificado |
| **Codex** | ZONAS-0, geometría vial y terreno, optimización, sistemas (simulación, grafo vial, datos) | Aprobarse a sí mismo; tocar archivos fuera de su tarjeta |
| **Antigravity** | Zonas pequeñas, modelado en Blender, integración de elementos urbanos, interfaz y E2E de interfaz | Cambiar el kit de fachadas, materiales, luz o posproceso sin tarjeta |
| **OpenCode** | Auditoría en solo lectura en las puertas de fase | Escribir en el repositorio |
| **Usuario** | Aprueba alcance, revisa visualmente, pasa el turno, integra en `main` | — |

Cada lote lo revisa otro agente distinto del que lo implementó (`AGENTS.md`, regla 4): Claude Code revisa a Codex y a Antigravity; el usuario verifica lo de Claude Code y, en las puertas de fase, OpenCode lo audita.

## 2. Orden recomendado

| Paso | Turno | Tarjeta | Rama | Depende de | Puede solaparse con |
|---|---|---|---|---|---|
| 0 | Usuario | Revisión visual de UNITY-PORT-1; decidir integración en `main`; aprobar la guía, VIDA y la enmienda de §5 | — | — | — |
| 1 | Codex | **ZONAS-0** (`handoffs/2026-11-16-ZONAS-0-encargo.md`) | `codex/zonas-0` | Paso 0 | Paso 1b |
| 1b | Antigravity | CIUDAD-VICTORIA-1, **solo investigación** (§3 de su encargo) | worktree `antigravity/victoria-investigacion` | — | Paso 1 |
| 2 | Claude Code | Revisión de ZONAS-0 e integración | — | 1 | — |
| 3 | Codex | **VIADUCTO-2** (`handoffs/2026-11-16-VIADUCTO-2-encargo.md`) | `codex/viaducto-2` | 2 | Paso 3b |
| 3b | Antigravity | **CIUDAD-VICTORIA-1** implementación | worktree `antigravity/ciudad-victoria-1` | 2 y 1b | Paso 3 |
| 4 | Claude Code | Revisión de 3 y 3b; integración en orden: VIADUCTO-2 y después CIUDAD-VICTORIA-1 | — | 3, 3b | — |
| 5 | Codex | **VIDA-1** (`docs/roadmap/VIDA-arquitectura.md` §4) | `codex/vida-1` | 4 | Paso 5b |
| 5b | Antigravity | Una tarjeta de herramientas HERR-* de la auditoría (solo `src/ui`) | worktree propio | 2 | Paso 5 |
| 6 | Claude Code | Revisión de VIDA-1 y de 5b | — | 5, 5b | — |
| 7 | Codex | **CIRCUNVALAR-1a** | `codex/circunvalar-1a` | 6 | — |
| 8 | Antigravity | **CIRCUNVALAR-1b** | `antigravity/circunvalar-1b` | revisión de 7 | — |
| 9 | Claude Code + OpenCode | Puerta de fase: revisión final, auditoría en solo lectura, prueba manual del usuario, integración en `main` | — | 8 | — |

**Por qué este orden:**
- ZONAS-0 va primero porque toda zona se apoya en el registro.
- VIADUCTO-2 va antes que VIDA-1 porque el tráfico circulará por los accesos del viaducto.
- Circunvalar va al final porque introduce la sección de calle, que conviene diseñar con el tráfico ya en marcha.
- Ciudad Victoria es una zona pequeña de modelado: encaja con Antigravity en paralelo a la geometría vial de Codex.

## 3. Trabajo en paralelo: reglas de worktree

Un solo escritor por checkout (`AGENTS.md`, regla 1). El paralelo solo se hace en **worktrees separados**, con contrato de integración.

1. **Ubicación:** `C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D-worktrees\<nombre>`, hermano del repositorio. Nunca en carpetas temporales.

   ```powershell
   git worktree add "../Pereira 3D-worktrees/ciudad-victoria-1" -b antigravity/ciudad-victoria-1 <base>
   ```

   Cada worktree instala sus dependencias o enlaza `node_modules`, y crea su propio índice de CodeGraph. No se copia el `.codegraph/` de otro checkout.
2. **Base:** siempre la última integración revisada (después del paso 2, la rama con ZONAS-0).
3. **Superficies disjuntas:** las tarjetas que se solapan en el tiempo no comparten archivos, con una única excepción: `src/domain/world/zones.ts`, donde **cada tarjeta solo añade su propia entrada** al final de `ZONES` y no modifica las ajenas. Claude Code resuelve ese único conflicto al integrar.
4. **`handoffs/STATE.md`** solo lo actualiza el checkout principal. Cada worktree escribe su progreso en su `handoffs/<fecha>-<lote>-resumen.md`. Al integrar, Claude Code traslada el resultado a STATE.
5. **E2E por turnos.** `playwright.config.ts` fija el puerto 5173 con `reuseExistingServer`: una segunda suite reutilizaría en silencio el servidor de otro worktree y probaría el código equivocado. Nunca correr dos suites E2E a la vez, ni con un servidor de desarrollo de otro checkout abierto en 5173. Antes de correrlas: comprobar que 5173 está libre. Hacer configurable el puerto es una tarjeta aparte (HERR-0 en la auditoría).
6. **Integración:** Claude Code fusiona en una rama de integración, en el orden de la tabla, y corre la suite completa una vez después de cada fusión. Ningún agente publica ramas ni fusiona en `main`.
7. **Al terminar:** el worktree se elimina con `git worktree remove` cuando su rama está integrada.

## 4. Cambio de turno (para el usuario)

1. Editar `handoffs/STATE.md`: **Turno activo**, **Lote activo** y **Rama Git**.
2. Abrir una sesión nueva del agente y pegar el prompt de la sección final de su encargo.
3. Al terminar el agente, comprobar que STATE dice `Turno activo = Claude Code` y pedirme la revisión.

Con trabajo en paralelo, STATE lista los dos turnos en una línea de **Progreso del lote**, por ejemplo: `codex: VIADUCTO-2 (codex/viaducto-2) · Antigravity: CIUDAD-VICTORIA-1 (worktree antigravity/ciudad-victoria-1)`.

## 5. Decisiones que necesita el usuario

1. **Revisión visual de UNITY-PORT-1** y, si la aprueba, su integración en `main` (avance rápido; ver `handoffs/2026-11-16-UNITY-PORT-1-cierre.md`).
2. **Enmienda del protocolo.** `docs/roadmap/PROTOCOLO-AGENTES.md`, sección «Prohibido», dice: «Afirmar precisión geográfica, o nombrar edificios, calles o eventos reales». Las tarjetas de zona piden representar edificios reales con nombre (Catedral, Viaducto, Éxito, Invico). Propuesta: «Afirmar precisión geográfica. Nombrar edificios, calles o lugares reales solo con fuente citada; nunca inventar eventos ni usar logotipos o marcas». Hasta que se apruebe, las tarjetas se atienen a su versión (nombre con fuente y sin marca).
3. **Aprobar la arquitectura de VIDA** (`docs/roadmap/VIDA-arquitectura.md`), incluida la limitación de doble sentido hasta VIAL-ATTR.
4. **Paralelo sí o no** en los pasos 1b, 3b y 5b.
5. **Medición en el equipo escolar de referencia:** sin ella, el presupuesto absoluto se verifica solo en este equipo.
