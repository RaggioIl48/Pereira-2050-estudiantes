# Pereira 2050 educational integration
Base a624352. Branch codex/pereira-2050-educativo. Delivery is local and retains the source branch histories.
Runners: Vitest, TypeScript, ESLint, Vite production build, Playwright Chromium.

## Specs

S1. “Crea una rama y worktree nuevos desde `a624352`.” “Comprueba la historia real de commits antes de integrar. No repitas merges de entregas ya incorporadas.”
S2. “Integra las carreteras y conserva sus correcciones de pendiente.” Check “Conducción por Fundadores–La Julia” and “Pavimento continuo e intersecciones”.
S3. “Integra Ciudad Victoria, conectando los nuevos modelos a la escena real; no basta con copiar sus GLB o mantener solo la demostración aislada.”
S4. “Antes de integrar, verifica el resultado final de las tres E2E antiguas que estaban pendientes.” “Integra el editor educativo y conserva el modo avanzado.”
S5. “Selección y modificación de edificios”, “Plantación de árboles, deshacer y guardar”, “Recuperación de cambios después de recargar” and “Recuperación de la ciudad de referencia”.
S6. “Retirar una vía y confirmar que el tráfico deja de utilizarla.” “Restaurar la vía sin alterar el proyecto original.” “Migración y compatibilidad de guardados.” “No cambies el esquema de persistencia sin autorización. Documenta el riesgo de que clientes antiguos ignoren el campo opcional `props`.”
S7. “Ejecuta pruebas focalizadas después de cada etapa y una verificación integral al finalizar.” "Capturas de Ciudad Victoria y Circunvalar", “Capturas del editor educativo”, “Comando de PowerShell para abrir la versión integrada” and “Problemas pendientes concretos”.
S8. “No reescribas el motor vial.” “No rediseñes el editor.” “No cambies los datos GIS originales.” “No alteres los modelos emblemáticos aprobados fuera del alcance de Ciudad Victoria.” “No implementes funcionalidades nuevas.” “No elimines worktrees existentes.” “No hagas merge a `main` ni push.”

## Tasks

- [x] T1 · S1–S2 · inline · Fast-forward cd56ad2, including b5f4833 and 6e8dc20. Four focused files passed (10 tests).
- [x] T2 · S3 · inline · Merge 060133f at 23f47d3 and mount all five models at 7c1a782. Thirteen focused tests and live scene checks passed.
- [x] T3 · S4–S6 · inline · Verify the three legacy tests at dda2db7, merge at 3d9507b and verify the road/editor boundary and save compatibility.
- [x] T4 · S5–S8 · inline · Final 573/573 Vitest and 3/3 focused Chromium tests, successful typecheck, lint and production build, live captures and PowerShell command.

## Log

L1. Original request.

```markdown
# PEREIRA 2050 — INTEGRACIÓN DEL NUEVO HITO EDUCATIVO

## OBJETIVO

Consolidar las tres entregas recientes de Pereira 2050 en una única versión jugable y editable.

No quiero nuevas funcionalidades ni una auditoría general.

Quiero probar la ciudad con sus nuevas carreteras, la nueva Ciudad Victoria y el editor sencillo para estudiantes.

## BASE ESTABLE

- Rama: `codex/pereira-2050-final`
- Commit: `a624352`

## ENTREGAS

### 1. Carreteras mejoradas

Rama: `codex/circunvalar-continua`

Incluye el piloto de pendiente `b5f4833` y las mejoras visuales posteriores.

Comprueba la historia real de commits antes de integrar. No repitas merges de entregas ya incorporadas.

### 2. Identidad visual de Ciudad Victoria

Rama: `gemini/ciudad-victoria-identidad`

Último commit reportado: `060133f`.

Incluye modelos de:

- Centro Cultural Lucy Tejada.
- Torre Central.
- Centro Comercial Victoria.
- Estación Victoria.
- Plaza Cívica Ciudad Victoria.

Incluye manifiesto georreferenciado, fuentes y catálogo de recursos.

### 3. Editor educativo

Rama: `claude/editor-educativo`

Contiene diez commits desde `a624352`.

Antes de integrar, verifica el resultado final de las tres E2E antiguas que estaban pendientes.

## TRABAJO

1. Crea una rama y worktree nuevos desde `a624352`.
2. Verifica el estado de las tres ramas y sus dependencias.
3. Integra las carreteras y conserva sus correcciones de pendiente.
4. Integra Ciudad Victoria, conectando los nuevos modelos a la escena real; no basta con copiar sus GLB o mantener solo la demostración aislada.
5. Integra el editor educativo y conserva el modo avanzado.
6. Resuelve únicamente los conflictos necesarios para que funcionen juntos.

## PRUEBAS OBLIGATORIAS

Comprueba:

- Conducción por Fundadores–La Julia.
- Pavimento continuo e intersecciones.
- Visualización de los nuevos hitos de Ciudad Victoria.
- Selección y modificación de edificios.
- Plantación de árboles, deshacer y guardar.
- Recuperación de cambios después de recargar.
- Recuperación de la ciudad de referencia.
- Retirar una vía y confirmar que el tráfico deja de utilizarla.
- Restaurar la vía sin alterar el proyecto original.
- Migración y compatibilidad de guardados.

Presta especial atención a la interacción entre la nueva geometría vial y los comandos de quitar o restaurar carreteras.

No cambies el esquema de persistencia sin autorización. Documenta el riesgo de que clientes antiguos ignoren el campo opcional `props`.

## RESTRICCIONES

- No reescribas el motor vial.
- No rediseñes el editor.
- No cambies los datos GIS originales.
- No alteres los modelos emblemáticos aprobados fuera del alcance de Ciudad Victoria.
- No implementes funcionalidades nuevas.
- No elimines worktrees existentes.
- No hagas merge a `main` ni push.

Ejecuta pruebas focalizadas después de cada etapa y una verificación integral al finalizar.

Evita repetir suites completas innecesariamente.

## ENTREGA

1. Rama consolidada y commit final.
2. Confirmación de las tres entregas incorporadas.
3. Pruebas ejecutadas.
4. Capturas de Ciudad Victoria y Circunvalar.
5. Capturas del editor educativo.
6. Comando de PowerShell para abrir la versión integrada.
7. Problemas pendientes concretos.

## CRITERIO DE ÉXITO

Un estudiante puede abrir Pereira 2050, reconocer Ciudad Victoria, modificar un edificio, plantar árboles, transformar una calle y guardar su propia propuesta sin perder la ciudad de referencia.

Prioriza mantener la versión jugable, el rendimiento y los datos del usuario.
```

L2. 060133f merged cleanly. Its standalone asset validator passed the geometry, byte guards, reused catalog assets and evidence checks. The baseline-relative source guard flags the inherited road integration when run on the combined branch.

L3. The four replacement building GLBs use their manifest axes and existing editable building IDs. Plaza Cívica uses its manifest rotation and centre, seated on the existing levelled terrain. Stage commit 7c1a782 passed 13 targeted tests. Chromium found the expected named GLB nodes under all five live scene groups. The original GIS service road remains visible inside the plaza.

L4. Exact editor tip dda2db7 has 11 commits on the base, including the documentation close. A clean archive of the tip ran `playwright test g1-persistence.spec.ts g1-toolbox.spec.ts` before merge. Persistence and the real-city canvas width passed. The toolbox interaction failed at line 55 because both the global toolbar and the toolbox expose “Cenital”. The integrated rerun passed after scoping the view controls to the toolbox. Merge 3d9507b retained the editor branch and advanced mode. Nine focused files passed (78 tests).

L5. `circunvalarGrade.test.ts` verifies removal and undo of `road_osm_560104833` in the real dataset, including traffic graph, pilot plan, elevation profiles, junction arms, round-trip save, terrain equivalence after reload and unchanged reference roads. The live renderer is verified separately. The integrated driving probe reached station 335.13 m. The walking and visual probe advanced 5.73 m and captured four views. Its first launch hit occupied port 5198, and its successful retry used 5208.

L6. Saving still uses schemaVersion 3 and the editor branch's optional `props`. Existing v3 saves without `props` import successfully. The parser at a624352 accepts a new v3 proposal but discards `props` during import and omits it on re-export. Trees can therefore disappear if a proposal is reopened and re-saved by that client. Keep the original export when exchanging files with old installations. No schema files were edited during integration.

L7. TypeScript and ESLint passed. The native immutable-review assessment reported that this runtime could not run it. Review mode settings were preserved. Browser and production acceptance results follow below.

L8. The source validator passed at 060133f with zero errors or warnings, including six protected asset hashes and all 13 artwork captures. The five new GLBs total 9,356 triangles. The integrated worktree verified all five names in the normal scene and produced separate live screenshots.

L9. Final checks passed. Vitest ran 573 tests in 83 files. TypeScript, ESLint and Vite production build exited 0. The distilled Chromium run passed all three tests in 13.6 minutes: corrected legacy toolbox, student selection and facade editing, three planted trees with undo/redo, save and reload, restore the reference city, and switch between advanced and simple modes. A separate Chromium scene probe removed and restored the La Julia road through the student card and checked live grade synchronization. GIS data and the guarded baseline assets match a624352. The persistence schema and serializer match dda2db7.

L10. Evidence from the integrated scene is available in the task's visualization folder. It includes the two Ciudad Victoria angles, four Circunvalar views, driving at La Julia and the student editor journey through the restored reference and advanced mode.

## Opening the integrated worktree

Run this PowerShell command in the integrated worktree:

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5210 --strictPort --open
```

Port 5210 keeps browser storage separate from other local previews. To continue a proposal from another preview, export it there and import it into this one.

## Known limitations

- The mapped service lane remains visible inside Plaza Cívica. The plaza's modelled terraces are decorative and the walking height still follows the existing terrain.
- The integrated application has no frame-time measurements on the target GPU. Vite reports a 1.49 MB minified JavaScript chunk (437 KB gzip).
- An older client can silently omit trees from a re-exported proposal as described in L6.
