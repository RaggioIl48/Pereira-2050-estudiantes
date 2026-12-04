# Pereira 2050 · Candidata de consolidación del 3 de diciembre de 2026

La candidata `codex/pereira-2050-gran-consolidacion` integra la optimización de renderizado, Circunvalar, Parque de la Libertad, Arboleda–Pinares y Parque El Lago. La rama es local y está a disposición del usuario para revisión visual.

## Git y alcance

La base verificada es `1213dca` en el repositorio local `.worktrees/integracion-circunvalar-final-repo`. Las otras ramas que descienden de esa base son entregas de trabajo. En el repositorio del checkout principal, los commits modernos residen en ese repositorio independiente y El Lago tiene su propia rama basada en `d0f48e3`.

| Entrega | Commit | Integración |
|---|---|---|
| Rendimiento | `845c7c9` | Fast-forward desde la base. Incluye `fcb0664`. |
| Neon | `d1a9c29` | Segundo padre de `a29b051`. Contiene `e703f10`, descendiente de `5959969`. |
| Arboleda–Pinares | `a3ae1e7` | Segundo padre de `804774c`. Contiene `2b010c6`. |
| Parque El Lago | `1ef9c22`, `7342c81`, `8b4aff3` | Aplicación selectiva de la reconstrucción, la optimización y las mediciones de Claude sobre `6d9e20d`. |

```mermaid
flowchart TD
  base["1213dca · base"] --> render["845c7c9 · rendimiento"] --> neonMerge["a29b051 · integración Neon"] --> pinaresMerge["804774c · integración Pinares"]
  base --> wave1["5959969 · ola 1"] --> wave2["e703f10 · ola 2"] --> libertad["d1a9c29 · Libertad"] --> neonMerge
  base --> pinares["2b010c6 · 11 huellas OSM"] --> report["a3ae1e7 · mediciones"] --> pinaresMerge
```

Las dos olas se incorporaron una sola vez por ascendencia. El merge de Pinares conserva las dos zonas en `zones.ts` y sus dos capas en `SceneContents.tsx`. Las cimentaciones de Villa Italia y la selección por edificio conservan su registro. `TreesLayer.tsx` mantiene las teselas de arbolado y excluye el área administrada por Libertad del arbolado procedural. Las capas nuevas mantienen sus condiciones de visibilidad.

## Integración de Parque El Lago

La reconstrucción y la optimización quedaron registradas en `claude/parque-el-lago` con base `d0f48e3`. Los tres commits se aplicaron sobre la candidata y se combinaron el registro de las zonas, las capas de escena, las exclusiones de arbolado y la agrupación de fachadas. El Lago conserva una tesela de fachadas editable y el modelo de agua optimizado. Las [capturas del sector](../../parque-el-lago/optimizacion/) y los [recuentos de llamadas de dibujo](../../../../handoffs/2026-12-03-PARQUE-EL-LAGO-optimizacion.md) corresponden al worktree de Claude. El [contrato de consolidación](../../../CONSOLIDATION_CONTRACT.md) documenta cómo generar las capturas y mediciones de El Lago desde un build identificado de la candidata.

Después de incorporar El Lago pasaron TypeScript, ESLint, el build de producción y 778 pruebas Vitest en 114 archivos. En Chrome, los dos escenarios de El Lago verificaron el acceso desde Lugares, la posición del parque, los modelos, el agua y la edición con deshacer de una fachada de la tesela fusionada. Chrome recibió los archivos del build por interceptación de peticiones. El validador Three.js r160 aprobó los cuatro modelos de la biblioteca de vehículos.

## Pruebas y capturas antes de incorporar El Lago

- TypeScript, ESLint, build de producción y Vitest completo. Vitest ejecutó 756 pruebas en 113 archivos. El diff desde `1213dca` no elimina archivos en `tests/`.
- Three.js r160 cargó los cinco GLB agregados o modificados y verificó sus cajas y triángulos. [Resultados de carga](mediciones/glb-r160.txt).
- Los validadores de Arboleda, La Rebeca, Gobernación, fachadas del corredor, catálogo modular y vehículos pasaron. Los de Circunvalar, Ciudad Victoria, mobiliario de calle y elementos urbanos conservan guardas Git de entregas antiguas. Esas cuatro guardas también fallan en `1213dca`. Sus comprobaciones de modelos completaron sin errores de geometría. [Resultados de los validadores](mediciones/validadores-glb.txt).
- Las capturas de producción en Alta muestran [Parque de la Libertad](capturas/libertad-alta.png) y [Arboleda–Pinares](capturas/arboleda-pinares-alta.png). La primera muestra La Valvanera, los senderos, la estación y la vegetación del parque. La segunda muestra el frente de las dos manzanas sobre Circunvalar. Playwright también capturó el [Monumento al Estudiante](capturas/libertad-monumento.png) y [La Valvanera](capturas/libertad-valvanera.png) a nivel de calle.
- El E2E de Libertad recorrió el acceso desde Lugares, comprobó el parque y los modelos y editó una fachada de Carrera 7 de 9 a 12 m. El botón **Deshacer** restauró sus 9 m. En Pinares, el E2E verificó el anclaje de Villa Italia, su recorrido con cámara de persecución, el cambio de altura y la exportación e importación v3.
- Los E2E aprobados verificaron la visibilidad de los sectores, el cambio de altura, la demolición reversible, los materiales tras recargar, la exportación e importación v3, el despeje de cámaras orbital y peatonal, las colisiones con las capas ocultas, los tres modos de conducción, el tráfico autónomo y el DPR de Equilibrado. [Sectores, conducción y renderizado](mediciones/e2e-sectores.txt) · [Libertad](mediciones/e2e-libertad.txt).

### Alcance de Playwright

El ejecutor devolvió `EACCES` al conectar con su propio servidor de loopback. Playwright usó Chrome con los archivos locales servidos por interceptación. El build de diagnóstico expuso los módulos de estado que importan las especificaciones de desarrollo. Las mediciones Radeon usaron el build de producción convencional.

La corrida exploratoria de 55 casos se interrumpió tras 12 resultados, con 7 aprobados y 5 fallos. Pasaron Pinares, las dos pruebas focalizadas de cámara, colisiones, Matecaña y dos escenarios de edición. Los casos fallidos de exploración, recorrido histórico de Plaza y los dos de importación Blender también fallaron al ejecutarlos en `845c7c9` dentro del entorno de pruebas. Quedó pendiente el diagnóstico del caso de guardado compartido entre URL históricas. [Corrida exploratoria](mediciones/e2e-exploratoria.txt) · [Referencia de producción](mediciones/e2e-referencia.txt) · [Referencia con instrumentación](mediciones/e2e-referencia-diagnostico.txt).

En el lote de 11 pruebas de sectores y funciones, pasaron 10 inicialmente. La prueba de foco de cámara en el oriente agotó 5 s al esperar el cambio a Peatonal tanto en la primera pasada de la candidata como en la referencia instrumentada. La candidata pasó la repetición aislada. Con Libertad y las pruebas aprobadas de la corrida exploratoria, quedaron 19 escenarios distintos aprobados. [Repetición del foco de cámara](mediciones/e2e-foco-camara.txt).

## Rendimiento en Radeon 760M

Medición en Chrome sobre ANGLE/D3D11, con compilaciones de producción de `845c7c9` y `804774c`. Viewport CSS de 1280 × 720, DPR de render de 1,5 en Alta y 1,25 en Equilibrado. Cada cámara fija usó la misma posición, objetivo y campo de visión en las cuatro series. En conducción se aplicó la misma entrada a partir del mismo punto. La posición de la cámara de persecución depende de la evolución del vehículo. Se tomaron tres ventanas de 3 s tras 3 s de estabilización, con sincronización vertical desactivada. Las comparaciones usan la mediana de cada serie.

El tiempo CPU mide el bucle de render y puede incluir espera al controlador. El tiempo GPU procede de consultas de temporización WebGL. El heap durante el cuadro y el heap retenido tras GC se registran por separado. Los recuentos de texturas y geometrías corresponden a los recursos que registra Three.js. Las llamadas de dibujo y los triángulos incluyen sombras y posprocesado.

Los valores de la tabla son FPS / p95 en ms.

| Vista | Alta ref. | Alta candidata | Equilibrado ref. | Equilibrado candidata |
|---|---:|---:|---:|---:|
| Parque Arboleda | 44,1 / 28,7 | 45,0 / 31,1 | 29,7 / 89,7 | 52,4 / 24,2 |
| Parque La Rebeca | 53,3 / 25,4 | 56,0 / 25,1 | 38,6 / 49,4 | 70,0 / 19,2 |
| Clínica Comfamiliar | 93,8 / 14,9 | 70,7 / 18,3 | 56,3 / 41,2 | 83,9 / 15,2 |
| Arboleda–Pinares | 72,4 / 18,8 | 61,7 / 21,5 | 46,2 / 52,2 | 71,4 / 19,1 |
| Parque de la Libertad | 55,8 / 23,3 | 39,0 / 32,1 | 38,0 / 67,1 | 46,9 / 27,7 |
| Circunvalar aérea | 40,8 / 30,6 | 44,6 / 30,7 | 27,9 / 86,7 | 44,6 / 25,8 |
| Conducción con tráfico | 56,9 / 22,7 | 56,9 / 23,8 | 25,5 / 109,7 | 74,2 / 16,5 |

- **Arboleda–Pinares.** En Alta, las tres ventanas en el encuadre de las dos manzanas dieron 57,8–63,2 FPS en la candidata y 71,9–77,0 FPS en la referencia. El mismo encuadre pasó de 335 a 391 llamadas y de 1.079.080 a 1.107.077 triángulos. La candidata en Equilibrado dio 70,1–77,2 FPS. La referencia en Equilibrado tuvo tareas largas y alta variabilidad. Estas series delimitan el coste observado en la candidata y el alcance de la comparación con el reporte previo.
- **Parque de la Libertad.** El encuadre de Alta pasó de 453 a 814 llamadas y de 2.261.760 a 2.763.107 triángulos. La referencia contiene la zona geográfica previa al sector. El censo de la candidata registra 19.792 triángulos de la capa del parque dentro del frustum en ese encuadre y cero en el de Pinares. El aumento incluye fachadas, mobiliario y otros elementos visibles en la misma vista.
- **Clínica y conducción.** Comfamiliar bajó en Alta de 93,8 a 70,7 FPS en esta pasada y subió de 192 a 224 llamadas. La conducción mantuvo la mediana de 56,9 FPS en Alta, con p95 de 22,7 a 23,8 ms. El coste de Comfamiliar queda abierto para una repetición controlada. La referencia de Equilibrado registró tareas largas en varios sectores y la dispersión impide atribuir diferencias de FPS al código.
- **Residencia.** Tres rondas seguidas en Alta incluyeron La Rebeca, Comfamiliar, Libertad, Pinares y el corredor aéreo, con regreso a Arboleda. La candidata mantuvo las 1.344 geometrías, 71 texturas y 346,1–346,2 MiB de heap retenido tras GC desde la primera visita. La referencia retuvo 336,5–336,6 MiB con 1.233 geometrías y 71 texturas. Las rondas registraron cero peticiones nuevas y las cuatro series registraron cero excepciones de página. La prueba cubre visitas repetidas en una sesión con la escena cargada.

Los datos por ventana y el censo por capa están en [Alta de referencia](mediciones/referencia-alta-metrics.json), [Alta candidata](mediciones/candidata-alta-metrics.json), [Equilibrado de referencia](mediciones/referencia-equilibrado-metrics.json) y [Equilibrado candidato](mediciones/candidata-equilibrado-metrics.json). El [CSV por perfil y sector](mediciones/serie-por-sector.csv) incluye FPS, p95, CPU, GPU, llamadas, triángulos, heap, texturas y geometrías.

## Ejecutar en PowerShell

```powershell
Set-Location -LiteralPath 'C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D\.worktrees\pereira-2050-gran-consolidacion'
git status --short --branch
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 5219 --strictPort
```

Abra `http://127.0.0.1:5219/` para Alta o `http://127.0.0.1:5219/?quality=balanced` para Equilibrado. En **Lugares**, puede visitar **Parque de la Libertad · Centro** y **Parque El Lago Uribe Uribe**. Desde **Parque Arboleda**, siga Circunvalar hacia Calle 6 y Calle 7 para revisar Villa Italia, Pin Bar y Club del Comercio.
