# Limpieza de disco del workspace

`p2050 cleanup` libera espacio borrando solo lo que se puede regenerar: builds, resultados de pruebas, caches y dependencias (`node_modules`) de worktrees que nadie está usando. Por defecto solo simula. Nunca borra worktrees, repositorios, respaldos ni evidencias.

## Uso rápido (PowerShell, desde `Documents\Pereira2050`)

```powershell
.\p2050.cmd cleanup                                          # simulación: builds, pruebas y caches
.\p2050.cmd cleanup -Classes build,test-output,tool-cache,deps   # simulación incluyendo node_modules
.\p2050.cmd cleanup -Classes build,test-output,tool-cache,deps -Execute   # borra lo elegible
```

La salida muestra:

1. El espacio libre del disco, con un aviso cuando baja del 15 % o de 60 GB.
2. El consumo por agente (con `-SkipUsage` se omite y la revisión es más rápida).
3. Cada worktree, activo o inactivo, con el motivo.
4. La lista exacta de carpetas elegibles y de carpetas conservadas, cada una con su motivo.

## Clases

| Clase | Carpetas | Cómo se regenera |
|---|---|---|
| `build` | `dist`, `dist-*`, `dist_*` | `npm run build` |
| `test-output` | `test-results`, `playwright-report`, `blob-report` | `npm run test:e2e` |
| `tool-cache` | `.vite`, `node_modules\.vite`, `node_modules\.cache` | Vite y las pruebas las recrean |
| `deps` | `node_modules` (exige `package-lock.json`) | `npm ci` |

`deps` no está entre las clases por defecto: hay que pedirla. Las clases y los umbrales están en `scripts\workspace\cleanup-policy.json`.

## Controles de seguridad

Una carpeta es elegible solo si pasa todos estos controles. Con `-Execute`, el script los repite justo antes de borrar cada carpeta.

| Control | Motivo |
|---|---|
| El worktree no está en `protectedWorktrees` de la política | San José, Terminal–Calle 17 y Pinares–Álamos–UTP están protegidos |
| El worktree no está bloqueado (`git worktree lock`) | Las vistas previas de `p2050 open` y las tareas se bloquean |
| No hay cambios sin confirmar ni archivos sin versionar fuera de lo ignorado | El trabajo pendiente nunca se toca |
| No hubo commits ni uso del índice en los últimos `inactiveDays` días | Un agente puede estar trabajando |
| No hay una tarea abierta en `registry\tasks` | La tarea es de un agente |
| Ningún proceso nombra el worktree en su línea de comandos | Servidores de Vite, pruebas o editores en marcha |
| La carpeta está dentro del worktree y fuera de `docs\evidence`, `.git`, `.cache`, `public`, `art`, `experiments`, `backups` y `local-data` | Evidencias, modelos y datos GIS no se regeneran con un comando |
| No es un enlace, no contiene enlaces y ningún otro worktree enlaza a ella | Varios worktrees comparten `node_modules` mediante enlaces de unión |
| Git la ignora y no contiene archivos versionados | Lo versionado no se borra |
| Se puede regenerar y se pudo medir completa | Si hay dudas, se conserva |

## Registro

- Cada ejecución guarda el plan completo en `local-data\cleanup\plan-<fecha>.json`.
- Con `-Execute`, cada borrado, omisión o error queda en `local-data\cleanup\cleanup-<fecha>.jsonl`, con la ruta, los bytes, la clase, el motivo y cómo regenerarla.

## Retirar worktrees completos

`cleanup` nunca retira worktrees. Para una tarea del workspace se usa `p2050 close-task`. Los worktrees de los repositorios antiguos (`Documents\Claude projects`) se retiran solo con autorización expresa del usuario, después de comprobar que:

- su commit y su rama están en el repositorio canónico;
- no hay cambios pendientes ni archivos ignorados valiosos;
- existe un respaldo verificado.

## Pruebas

`tests\unit\workspace\cleanup.test.ts` crea un workspace temporal con worktrees, enlaces y un proceso en uso, y comprueba qué borra y qué conserva el script real. Se ejecuta con `npm test` en Windows.
