# Integración Pereira 2050 · primera etapa · 22 de noviembre de 2026

Rama `integration/pereira-2050`, worktree `../Pereira 3D-worktrees/integration-2050`, base `e27ade3` (`claude/unity-visual-port`, con SPRINT-2). Sin push ni fusión a otras ramas.

## Incorporado, en orden de dependencias

| Paso | Origen | Qué entra | Conexión real |
|---|---|---|---|
| 1 | `codex/gis-sprint-1` (Astra) | Sector oriental generado de OSM y Terrarium (194 edificios, 37 vías, 15 manzanas), carga incremental y ampliación de guardados. | El terreno del sector se une antes de `conditionTerrain`: relleno de cauces, calzadas niveladas, estribos y cimentaciones le aplican sin cambios. |
| 2 | Opus (`fab155d`…`e27ade3`, base) | Cimentaciones, relleno de cauces, perfil nivelado con taludes, estribos a cota de acceso. | Ya en la base. |
| 3 | `gemini/modular-buildings` (Antigravity) | Catálogo modular, 3 GLB, cargador Three.js. | Nuevo `modularDressing.ts`: los edificios rectangulares de los sectores GIS se dibujan con el modelo del catálogo que mejor encaja con su ancho, fondo y altura editables, elegido de forma determinista por su ID. Se apoyan en su cimentación y se editan como cualquier modelo. No se guarda nada nuevo. |
| 4 | `codex/plaza-salto` (PS-B) | Lustrabotas, mobiliario exclusivo de la plaza, Catedral revisada. | Revisión técnica de Claude Code: IDs intactos, variantes solo en la plaza. Conflicto único en `STATE.md`, resuelto conservando ambas bitácoras. |

No incluido: `gemini/vehicle-library` (por indicación del usuario) y `antigravity/edit-ui` (sin commits nuevos).

## Verificación

- Vitest 451/451 (60 archivos), typecheck, lint y build (aviso de bloques grandes ya existente).
- Censo de la ciudad integrada (`scripts/evidence/slope-census.ts -- --levelled`, ahora con los sectores): 9.286 vías ordinarias, 0 triángulos enterrados; 9.707 empalmes, 46 con escalón > 10 cm (los mismos que antes: las costuras del sector no añaden ninguno). Sector: 194 edificios, 191 con cimentación (33 pilotes, 109 escalonados, 49 zócalo), desnivel máximo 11,7 m; 153 con modelo del catálogo (124 vivienda de ladrillo, 28 comercial con locales, 1 concreto moderno), 41 procedurales.
- E2E Chromium 5/5: `integration-2050` (sector oriental cargado, modelos del catálogo y cimentaciones en escena; cambiar la altura de un edificio vestido, autoguardado, recarga: misma altura, mismo ID, mismo número de edificios, modelo presente), `sprint2-slopes` 2/2 y `plaza-monument` 2/2. Capturas en `docs/evidence/G1/INTEGRACION-2050/` (01 sector desde el aire, 02 ladera con pilotes, 03 vista cercana, 04 tras editar y recargar).

## Problemas para el siguiente paso (Prompt 4)

- Personalización de edificios: el vestido modular es derivado; elegir modelo, variante o materiales por edificio y guardarlo exige un campo nuevo o `models` embebidos (`createCatalogModelAsset`). Cambio de esquema: requiere autorización.
- Los 194 edificios del sector no tienen altura ni uso verificados: el modelo elegido es una estimación por tamaño.
- Circulación y conducción: no se verificó si los vehículos de prueba y la vida urbana se apoyan en la calzada nivelada; `roadSurface.heightAt` da la altura de calzada y talud que necesitan. La biblioteca de vehículos de Antigravity queda por integrar.
- 39 estribos de puente y 5 empalmes con calles perfiladas conservan escalones > 10 cm.
