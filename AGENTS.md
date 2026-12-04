# Pereira 3D — reglas del equipo

## Propósito
Construir un prototipo editable en 3D del centro de Pereira (Plaza de Bolívar y viaducto) sobre datos abiertos, con varias vistas y recorrido a pie. Es una aproximación, no cartografía oficial.

## Roles y autoridad
- Claude Code: arquitecto, implementador del núcleo (datos, modelo, render a escala, cámaras, recorrido) y revisor técnico. Define arquitectura, modelo de datos, límites y decisiones; escribe las tarjetas de tarea; revisa lo que implementan otros agentes.
- Google Antigravity: implementador de interfaz (paneles, formularios) y pruebas E2E, sobre contratos fijados en sus tarjetas.
- OpenCode: auditor independiente en modo solo lectura. Puede recibir tarjetas de implementación si el usuario lo decide. El reparto exacto está en `docs/roadmap/PROTOCOLO-AGENTES.md`.
- Usuario: coordinador. Aprueba alcance, arquitectura, correcciones y versiones.

## Reglas
1. Nunca permitir que dos agentes modifiquen el mismo worktree, la misma rama o el mismo archivo compartido al mismo tiempo. Cada tarea tiene su propio worktree en el workspace canónico (ver `docs/MULTI_AGENT_WORKFLOW.md`).
2. Claude Code, Antigravity, OpenCode y los demás agentes modifican código solo durante su tarea registrada (`registry\tasks` del workspace) o su turno (`handoffs/STATE.md`), y dentro de los archivos de su tarjeta.
3. Durante una auditoría, el agente auditor trabaja en modo solo lectura.
4. Lo que implementa un agente lo revisa otro: Claude Code revisa a Antigravity; lo de Claude Code lo verifica el usuario y, en las puertas de fase, lo audita OpenCode. No intercambiar estos roles sin autorización.
5. Ningún agente amplía el alcance sin aprobación del usuario.
6. No afirmar precisión geográfica. Los datos abiertos son una aproximación: se citan sus fuentes, y lo estimado (como las alturas sin dato) se marca como tal.
7. Los edificios y carreteras deben existir como datos editables, no solamente como mallas 3D.
8. Cada objeto debe tener identificador estable y propiedades explícitas.
9. Las carreteras se representan mediante nodos ordenados; cambiar nodos debe regenerar su geometría.
10. Guardar y cargar debe reconstruir la escena desde los datos.
11. Evitar cuentas, backend remoto, nube, telemetría y servicios pagos en el MVP.
12. No borrar datos, ejecutar comandos destructivos ni hacer refactors amplios sin autorización.
13. Todo hallazgo debe incluir evidencia, archivo, pasos de reproducción e impacto.
14. Un informe de auditoría no equivale automáticamente a una orden de corrección. Claude Code debe evaluarlo.
15. Una funcionalidad solo se considera terminada tras pruebas automatizadas pertinentes y verificación manual documentada.
16. Usar Git para conservar versiones revisables.

## Consolidación obligatoria

Toda consolidación debe cumplir [el contrato de consolidación](docs/CONSOLIDATION_CONTRACT.md) y actualizar [el manifiesto](docs/consolidation-manifest.json). Identificar la base aprobada, los commits de origen y su incorporación, y usar una rama y un worktree de integración. Verificar en el navegador el build de producción identificado por su commit, con los sectores y fachadas realmente dibujados. Registrar pruebas, capturas y mediciones de los sectores incorporados. Mantener la candidata pendiente de aprobación visual del usuario hasta recibirla.

## Workspace canónico

El trabajo se hace en `Documents\Pereira2050`: un repositorio canónico (`repo\`) y un worktree por tarea (`worktrees\`), administrados con `.\p2050.cmd`. Ver [la arquitectura](docs/WORKSPACE_ARCHITECTURE.md), [el flujo multiagente](docs/MULTI_AGENT_WORKFLOW.md) y [la recuperación](docs/REPOSITORY_RECOVERY.md).

- Crear tareas con `.\p2050.cmd new-task` y declarar con `-SharedFiles` los archivos de `scripts/workspace/shared-files.json` que se van a modificar.
- Entregar con `.\p2050.cmd verify -Task <id> -RunTests -MarkDelivered`. Una rama cuyo agente sigue trabajando no se integra.
- No ejecutar `git gc`, `git prune`, `git worktree prune`, `git reset --hard` ni `git clean` en ningún repositorio de Pereira 3D. Los almacenes antiguos de `Documents\Claude projects` son de solo lectura.
- `main` no se modifica y no se hace push. `approvedBase` en `workspace.json` solo lo cambia el usuario.

## Modelo conceptual mínimo
- UrbanProject: versión del esquema, metadatos, edificios y carreteras.
- Building: id, posición, rotación, anchura, profundidad, altura, tipo.
- Road: id, anchura, tipo y lista ordenada de nodos.
- RoadNode: id y posición.
- La representación visual se deriva de estas entidades.

## Criterio de terminado
La aplicación inicia; los criterios de aceptación se cumplen; las pruebas pasan; se ha probado el flujo manual; se registran limitaciones; el usuario puede revisar antes de aprobar una versión estable.
