# Guía del usuario — cómo coordinar a los agentes

Sustituye a `PEREIRA-3D-INSTRUCCIONES.md` (carpeta `Pereira 3D - handoff/`), cuyo backlog T2…T6
contradecía la decisión D-012. Versión: 2026-11-06.

## Qué es el proyecto
Un editor 3D de una maqueta **conceptual** de la Plaza de Bolívar de Pereira, que evoluciona hacia
un simulador de ciudad. No es una reproducción geográfica exacta. Hoja de ruta: `docs/roadmap/README.md`.

## Quién hace qué
| Agente | Hace | Escribe en |
|---|---|---|
| Claude Code | Diseña tarjetas y revisa el diff de cada una | `docs/`, `handoffs/` |
| Antigravity | Interfaz y escena 3D, E2E | `src/ui`, `src/scene`, `tests/integration`, `tests/e2e` |
| OpenCode | Dominio, persistencia, simulación; audita en solo lectura | `src/domain`, `src/persistence`, `src/sim`… (desde F2) |
| Tú | Apruebas, pasas el turno, pruebas a mano cada fase | `handoffs/STATE.md` (el campo de turno) |

Regla madre: **nunca dos agentes a la vez.**

## El canal: el repositorio
Los agentes no comparten conversación ni necesitas adjuntarles archivos. Cada uno abre el
repositorio y lee por ruta. Tres mecanismos:
1. `handoffs/STATE.md`: el testigo. Dice de quién es el turno y qué tarjeta está activa.
2. `handoffs/*-resumen.md`: lo que cada implementador dejó escrito al terminar.
3. Git: el diff y los commits son la evidencia.

## Ciclo de un lote
Un **lote** son de 2 a 4 tarjetas del mismo agente (tabla «Lotes por fase» en `docs/roadmap/README.md`).
```
Tú: pones Turno activo y Lote activo en STATE.md (hoy: Antigravity, F1-A)
Tú: abres sesión nueva en el agente y pegas el prompt de arranque
Agente: tarjeta 1 (pruebas que fallan → código → verde → commit) → tarjeta 2 → … → resumen → STATE (turno: Claude Code)
Tú: abres sesión en Claude Code: "Revisa el lote F1-A"
Claude Code: revisa los commits del lote en una pasada → informe corto → STATE (turno: Usuario)
Tú: decides qué se corrige; el mismo agente hace una ronda de ajuste
Tú: apruebas y pones el siguiente lote
```
Un lote por sesión; al terminar, cierras la conversación. Si una tarjeta falla, el agente se detiene
ahí y te devuelve el turno con lo que completó.

## Prompts de arranque
Están en `docs/roadmap/PROTOCOLO-AGENTES.md` (Antigravity, OpenCode, OpenCode como auditor, Claude
Code). Reemplaza `<ID>` y `<ARCHIVO>`.

## Mapa de archivos
| Ruta | Qué es |
|---|---|
| `AGENTS.md` | Reglas del equipo (autoridad máxima) |
| `specs/01-plaza-bolivar-editable-model.md` | Spec y criterios del editor |
| `docs/DECISIONS.md` | Decisiones aprobadas |
| `docs/OPUS_ARCHITECTURE_PLAN.md` | Arquitectura del editor |
| `docs/roadmap/` | Fases F0 a F9, tarjetas y protocolo |
| `docs/WORKFLOW_2AGENTS.md` | Ciclo de turnos |
| `prompts/` | Rol de cada agente |
| `handoffs/STATE.md` | Turno y estado |
| `reviews/REMEDIATION_PLAN_01.md` | Contrato de la fase F1 |

## Comandos
```bash
npm install
npm run dev          # http://localhost:5173
npm run typecheck
npm run lint
npm run test
npm run test:e2e
npm run build
```
