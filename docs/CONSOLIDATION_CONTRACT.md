# Contrato de consolidación de Pereira 2050

Una entrega se considera integrada cuando su procedencia se puede comprobar en Git y su comportamiento se puede reproducir en el build de producción de la candidata. La aprobación visual corresponde al usuario.

## Git y manifiesto

1. Registrar la base aprobada, crear una rama y un worktree de integración y comprobar que contienen la base. Trabajar sobre commits identificados de las entregas.
2. Actualizar [el manifiesto](consolidation-manifest.json) con cada entrega, sus commits de origen, el commit que la incorpora, el método de integración y los sectores o funciones afectados. `integratedSnapshot` identifica el árbol donde quedó integrado el conjunto de entregas. La revisión del build se registra por separado.
3. Verificar con `git merge-base --is-ancestor` que los commits incorporados por ascendencia estén en el historial. Para un portado selectivo o squash, registrar sus commits de origen y verificar contra el árbol integrado los archivos, registros y comportamientos que corresponden a esa entrega. Documentar los conflictos cuya resolución afecte el resultado.
4. Revisar que el alcance siga siendo el aprobado. La candidata queda en estado `pending-user-visual-review` mientras el usuario revisa las evidencias. Integrar a la rama principal o publicar requiere autorización.

## Identificación de la compilación

La aplicación muestra **Versión** y el hash abreviado en el encabezado. Su título emergente y la metaetiqueta `pereira-build-revision` conservan el SHA completo. Vite lo toma de `HEAD` al iniciar el servidor o construir. Un asterisco en la interfaz indica cambios locales, identificados como `-dirty` en la metaetiqueta. Una revisión `unknown` indica que Git no pudo identificar el origen. Las evidencias de cierre deben venir de un build de producción de árbol limpio con el SHA completo de la candidata.

## Verificación en el navegador

- Abrir cada parque desde **Lugares** en la misma aplicación. Comprobar el destino de la cámara y la geometría enviada al renderizador con la cámara activa.
- Para cada lote de fachadas, verificar que los IDs del manifiesto tengan triángulos con su material de pared en la malla detallada de la aplicación. En cada manzana comprobar que hay paredes proyectadas en pantalla y sin otra edificación delante. Capturar los puntos de vista que sustentan el resultado.
- Ejecutar la compilación, el análisis estático y las pruebas pertinentes. Documentar el commit ejecutado, la configuración, los resultados, las capturas y los pasos de reproducción. Registrar las limitaciones de las verificaciones realizadas.
- Para un sector incorporado que tenga medición pendiente, medir al menos **Alta** y **Equilibrada** en el mismo build y con encuadres iguales. Registrar dispositivo, viewport, DPR real, ventanas de muestreo, FPS, p95 del fotograma, llamadas de dibujo y triángulos. Los tiempos CPU/GPU se registran cuando el navegador los expone. Los perfiles se miden de forma secuencial.

## Reproducir la candidata

Ejecutar desde su worktree con las dependencias instaladas y Chrome disponible.

```powershell
git status --short
$commit = git rev-parse HEAD
npm.cmd test
npm.cmd run lint
npm.cmd run build -- --outDir dist/consolidation
$env:E2E_DIST = 'dist/consolidation'
$env:E2E_EXPECTED_COMMIT = $commit
npm.cmd run test:e2e -- tests/e2e/consolidation.spec.ts --output test-results/consolidation
Remove-Item Env:E2E_DIST, Env:E2E_EXPECTED_COMMIT
```

La prueba usa los archivos compilados mediante interceptación de peticiones. Las capturas y el inventario de fachadas que genera Playwright quedan en `test-results/consolidation`. Buscar **Versión** en las capturas y contrastarla con el SHA registrado.

```powershell
$common = @(
  '--server', 'static', '--dist', 'dist/consolidation',
  '--scenes', 'el-lago-general,el-lago-aerea', '--dpr', '1.5',
  '--warmup', '8', '--run', '8', '--samples', '3',
  '--channel', 'chrome', '--headless', '1', '--expect-commit', $commit,
  '--out', 'test-results/el-lago', '--shots', 'test-results/el-lago'
)
node scripts/evidence/perf-2050.mjs @common --label alta --query '?quality=high'
node scripts/evidence/perf-2050.mjs @common --label equilibrada --query '?quality=balanced'
```

Estos comandos producen un JSON por perfil con el SHA leído de la página, poses, datos por ventana, dispositivo y errores, además de las capturas. Guardar la evidencia con la entrega para que el usuario pueda verificar la revisión exacta sin recompilarla.

## Herramientas del workspace

El workspace canónico (`Documents\Pereira2050`, ver [la arquitectura](WORKSPACE_ARCHITECTURE.md)) automatiza los pasos de este contrato sin reemplazarlos. Ninguna herramienta hace merge, push ni modifica `main`.

| Paso del contrato | Herramienta |
|---|---|
| Base aprobada y candidata | `workspace.json`: `approvedBase` solo lo cambia el usuario; `candidate` lo actualiza el integrador al cerrar una consolidación autorizada |
| Rama y worktree de integración | `.\p2050.cmd new-task -Agent <agente> -Name consolidacion-<fecha> -Base candidate -SharedFiles docs/consolidation-manifest.json` |
| Entregas, dependencias y conflictos antes de integrar | `.\p2050.cmd plan -Out local-data\plan-consolidacion.md` simula cada entrega con `git merge-tree` y lee las entregas ya registradas en el manifiesto |
| Procedencia y pruebas de una entrega | `.\p2050.cmd verify -Task <id> -RunTests` |
| Build de producción identificado por su commit | `.\p2050.cmd open -Ref <commit>` construye en un worktree limpio y comprueba `pereira-build-revision` antes de servir |
| Entregas que siguen en repositorios antiguos | `.\p2050.cmd sync` y después `new-task -Adopt` (ver [el flujo multiagente](MULTI_AGENT_WORKFLOW.md)) |
