# F9 — Simulador integrado

**Objetivo:** que todo funcione junto, de forma estable durante semanas simuladas, y que una persona nueva lo entienda. Ningún sistema nuevo.
**Rama:** `fase/f9-integracion`.

**Puntos de ataque:** 90 días seguidos a ×300; borrar en el editor toda la red y simular; 1000 ciudadanos; cargar una partida de una versión anterior (rechazo claro); pestaña en segundo plano; ciudad sin comercios; primera vez sin leer nada.

---

### F9-T1 — Informe automático y equilibrio
OpenCode · L · Depende de: F8
**Archivos:** `scripts/sim-report.ts` (nuevo), `src/sim/report.ts` (nuevo), `src/sim/params.ts`, `package.json` (solo añadir el script `sim:report`), `tests/unit/sim/report.test.ts` (nuevo), `tests/fixtures/golden-report.json` (nuevo), `docs/BALANCE.md` (nuevo)
**Contrato:**
```ts
runHeadless(project: UrbanProject, seed: number, days: number): DailyReport[]
checkHealth(report: DailyReport[]): { ok: boolean; problems: string[] }
```
`npm run sim:report -- --days 30 --seed 1` imprime un CSV con los KPIs diarios. Debe ejecutarse con `vite-node` (ya presente como dependencia de `vitest`); si no se puede, **parada obligatoria**.

Rangos de salud para la semilla, días 7 a 30, con 3 semillas distintas (si no se alcanzan, se ajustan **solo los parámetros**; cada cambio y su motivo, en `docs/BALANCE.md`):

| Indicador | Rango |
|---|---|
| `wellbeing` | 40 a 90 |
| `unemploymentRate` | ≤ 30 % |
| `openBusinesses` | ≥ 50 % de los comercios |
| `municipalCr` | no llega a 0 en 30 días |
| `avgHouseholdCr` | sin caída continua a 0 |
| `failedTrips` | ≤ 1 % de los viajes |
| `totalMoney` | 0 siempre |

**Pruebas:** `checkHealth` detecta cada problema con informes falsos; informe de 7 días igual a `golden-report.json` (la prueba de regresión del determinismo; actualizarlo exige justificarlo en el resumen).
**Hecho si:** las 3 semillas pasan. `docs/BALANCE.md` deja claro que se calibró para que el modelo sea estable, no para reflejar datos reales.

### F9-T2 — Rendimiento
OpenCode · M · Depende de: F9-T1
**Archivos:** `src/sim/**` (solo optimizaciones sin cambio de resultados), `tests/unit/sim/performance.test.ts` (nuevo), `docs/LIMITATIONS.md`
**Contrato:** con 1000 ciudadanos, media ≤ 2 ms por tick a lo largo de 3 días; ≤ 500 MB de memoria tras 90 días simulados. **El hash de `golden-report.json` no debe cambiar**: una optimización que altera resultados es un defecto. Si no se alcanza, no relajar el valor: informar de lo medido y de las opciones (incluido un Web Worker, que requeriría aprobación).
**Pruebas:** `performance.test.ts` mide e informa; en CI local se usa un margen ×3 para evitar fallos por carga de la máquina. Registrar en el resumen las cifras reales y la máquina.
**Hecho si:** se cumple el presupuesto o hay una decisión del usuario registrada.

### F9-T3 — Escenario de inicio y primera experiencia
Antigravity · M · Depende de: F9-T1
**Archivos:** `src/ui/Onboarding.tsx`, `src/ui/AboutDialog.tsx` (nuevos), `src/App.tsx`, `src/ui/HelpPanel.tsx`, `src/ui/CityPanel.tsx`, `src/ui/EconomyPanel.tsx`, `src/ui/CulturePanel.tsx`, `src/styles.css`, `README.md`, `tests/integration/Onboarding.test.tsx` (nuevo), `tests/e2e/f9-first-run.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`
**Contrato:**
- Primera ejecución: guía breve de 4 pasos (editar, simular, observar, cambiar algo), que se puede omitir y no vuelve a aparecer (bandera en `localStorage`, tolerante a fallos).
- Paneles reorganizados en pestañas: Ciudad, Transporte, Economía, Cultura. Navegables por teclado.
- `AboutDialog`: «Simulación conceptual con parámetros de diseño. No reproduce la ciudad de Pereira ni sirve para predecir nada sobre ella.» También visible en el README.
- El título de la app pasa a **Pereira 3D — Simulador urbano**.
**Pruebas:** E2E: primera visita, guía, omitir, recargar, ya no aparece. Integración: `localStorage` bloqueado no rompe nada.
**Hecho si:** una persona nueva completa los 4 pasos; documentar la sesión en `MANUAL_TESTS.md`.

### F9-T4 — Prueba final y `v1.0.0`
Antigravity + Usuario · M · Depende de: F9-T2, F9-T3
**Archivos:** `tests/e2e/v1-full-flow.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`, `docs/LIMITATIONS.md`, `docs/evidence/F9/*`, `README.md`, `package.json` (solo la versión)
**Contrato:**
- E2E: editar, simular ×300 varios días, guardar partida, recargar, cargar, ver los KPIs.
- Compatibilidad: siguen abriendo `tests/fixtures/project-v1.json` a `project-v4.json`. Desde esta versión, las partidas guardadas pasan a requerir migración.
- Matriz manual completa con evidencia. 11 criterios del spec original, más los objetivos de cada fase.
- `LIMITATIONS.md` consolidado.
- Auditoría final de OpenCode (solo lectura) y revisión de Claude Code.
**Hecho si:** el usuario recorre la aplicación y aprueba. Merge a `main` y etiqueta `v1.0.0`.

---

## Después de `v1.0.0` (sin diseñar, cada uno requiere aprobación)

- Datos reales: importar geometría y validar, cuando el usuario lo decida y con fuentes verificadas.
- Edición en caliente durante la simulación.
- Semáforos y modelo vehicular más fino.
- Web Worker, si el tamaño de la ciudad lo exige.
- Escenarios de emergencia (excluidos por D-002).
