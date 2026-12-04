# Handoff para Codex — CIRCUNVALAR-VIAL (Av. Circunvalar, Parque La Rebeca – Parque Arboleda)

**Fecha:** 2026-12-01
**Origen:** Claude Code, rama `claude/circunvalar-vial-rebeca-arboleda` (worktree `Pereira 3D-worktrees/circunvalar-vial`), base `0a1d9d8`.
**Sin merge ni push.** Evidencia completa: `docs/evidence/G1/CIRCUNVALAR-VIAL/README.md`.
Responde a `handoffs/2026-12-01-PARQUE-ARBOLEDA-CORREDOR-VIAL-CODEX.md` (Antigravity), puntos 1, 2 y 4.

## Qué cambia

1. **Rasante del corredor** (`src/domain/world/circunvalarCorridor.ts`, nuevo): las 15 vías de Calle 8 a Calle 1 se nivelan
   (`GRADED_STREETS`) con tope de 12 %. Entre Calle 8 y Av. Juan B. Gutiérrez (s = 0–412) siguen una rasante de diseño
   con PVI y curvas parabólicas (`CIRCUNVALAR_CORRIDOR_ALIGNMENT`); al este conservan sus juntas. Estimada.
2. **Controles por nodo** (`circunvalarCorridorControls.ts`, generado por `scripts/evidence/circunvalar-corridor/design.ts --write`;
   no editar a mano).
3. **Conexiones** (`CIRCUNVALAR_CORRIDOR_CONNECTIONS`): 8 transversales niveladas en la cuadra contigua (tope 15 %), con
   plataforma horizontal de 6,25 m a cada lado del nodo de la junta (`plateauM`).
4. **Acceso este de Parque Arboleda** (`PARQUE_ARBOLEDA_EAST_ACCESS = road_osm_1008277612`): sube de 25,9 m (junta con
   Calle 5) a 26,65 m, el piso del centro comercial. Antes bajaba a 20,77 m contra el zócalo.

## Archivos compartidos tocados (revisar con cuidado)

| Archivo | Cambio | Efecto fuera del corredor |
|---|---|---|
| `src/domain/world/streetGrades.ts` | `GradedStreet.alignment?`, `GradeControl.plateauM?`; `...CIRCUNVALAR_CORRIDOR_GRADED_STREETS` en `GRADED_STREETS` | Ninguno: campos opcionales. La prueba `circunvalarCorridor.test.ts` comprueba que los perfiles de todas las demás calles niveladas son idénticos |
| `src/domain/geometry/gradeProfile.ts` | Con `alignment`, la rasante reemplaza al terreno suavizado; el control con `plateauM` fija la plataforma de su pin | Ninguno sin esos campos |
| `src/domain/world/verticalAlignment.ts` | Nuevo: `alignmentHeight` (tangentes + parábolas simétricas) | — |
| `src/domain/geometry/pilotPavement.ts` | Tipo de cara `graded`: recorta las aproximaciones como `pilot` y conserva el acabado ordinario | Ninguno: solo lo produce `withClippedStreets` |
| `src/domain/geometry/roadMesh.ts` | `RoadMeshPilot.graded?`; las cuñas (*seams*) de una calle `graded` o de aproximación entran al recorte | **Sí, pequeño**: antes solo las del piloto. Una cuña de una aproximación del piloto Fundadores–La Julia que caiga sobre el piloto ahora se recorta. Las pruebas del piloto pasan sin cambios |
| `src/domain/geometry/roadSeams.ts` | Sin extremo opuesto del mismo ancho, la cuña exterior se cierra con el extremo opuesto de otra calle nivelada en la misma junta, cada lado con su semiancho | **Sí, una cuña**: además de las 5 juntas 10,5↔7 m del corredor, `road_osm_78604349` × `1057382267` en `jct_osm_899431115` (x ≈ 153), ambas niveladas a −22,5 m: la cuña coincide con el perfil en sus tres esquinas. Las 43 cuñas existentes no cambian |
| `src/domain/geometry/pilotStreetPlan.ts` | `withClippedStreets(pilot, roads, junctions, ids, streets)` | Devuelve el plan del piloto intacto si ninguna vía listada está nivelada |
| `src/scene/RoadsLayer.tsx` | Usa `withClippedStreets(..., CIRCUNVALAR_CORRIDOR_ROAD_IDS)` para la malla | — |

No se tocaron: `facadeSpec.ts`, `facades.ts`, `detailedBuildings.ts`, `zones.ts`, `BuildingsLayer.tsx`, modelos Blender,
cámaras, persistencia v3, herramientas educativas, colisiones ni tráfico.

## Lo que Codex debe saber

- **`jct_osm_881234221` (Calle 6 × Circunvalar) ya no tiene parche de `junctionPavement`.** Todas sus ramas son
  calles niveladas y el módulo las excluye por diseño. `tests/unit/gis/junctionPavement.test.ts` se reorientó: el
  parche se prueba en `jct_osm_881267263`, y en `881234221` se prueba una sola capa sin huecos con el recorte del
  corredor. `docs/evidence/ROAD-JUNCTIONS/README.md` y `scripts/evidence/road-junctions.mjs` siguen citando
  `881234221` como cruce piloto: quedan desactualizados en ese punto.
- **Cotas de piso.** 86 de 742 edificios cercanos cambian de piso porque el terreno se nivela a las calles (regla
  `foundationPlan` existente). Parque Arboleda +0,15 m; torre Gemini `w806206873` −0,63 m; `w806206888` y `w806206943`
  sin cambio. Lista en `docs/evidence/G1/CIRCUNVALAR-VIAL/perfiles/despues/foundations.json`.
- **Holgura −2,5 m de la rampa** (`collision-manifest.json` de Parque Arboleda): la métrica da −semiancho cuando el eje
  toca la huella. El nodo final está **sobre** la fachada (x = 1220,73) y el pavimento termina al ras, sin entrar al
  edificio; es el acceso. No se retrajo el nodo (propuesta 2 de Antigravity) porque la causa era la cota, no la planta.
- **Plaza de Arboleda (26,85 m)**: no se tocó. La avenida frente a ella queda a 27,2–28,0 m (antes 27,7), entre la plaza
  y la acera sur (28,95 m). La pregunta 4 de Antigravity (empatar el bordillo) sigue abierta para quien sea dueño de la plaza.
- **Calle 5 `road_osm_286339311`** cerca del acceso: 21,1 % en 5 m (antes 20,5 %).
- **Muesca en las esquinas interiores 7 ↔ 10,5 m (pendiente).** `jct_osm_881192038` y `jct_osm_881197967`: un auto que corta
  la curva por dentro cae ~0,3 m. La segunda ya estaba en la base. Propuesta: transición en `roadSeams` con cota por
  esquina (`RoadSeam` hoy tiene una sola cota y la comparten malla, terreno y colisiones). Ver README, Limitaciones.
- **Holgura de borde 0,13–0,90 m** entre calzada nivelada y terreno (malla de 10 m, `gradeTerrainToStreets`): igual que
  el piloto oeste; el peatón la sube como bordillo. No se tocó el motor de terreno.
- **Recorridos A–E** en Chromium/Radeon 760M antes y después: `docs/evidence/G1/CIRCUNVALAR-VIAL/recorridos/`.

## Verificación

```
npx tsc --noEmit
npm run lint
npm run build
npx vitest run
npx vitest run tests/unit/gis/circunvalarCorridor.test.ts tests/unit/gis/junctionPavement.test.ts
E2E_PORT=5291 npx playwright test tests/e2e/parque-arboleda.spec.ts tests/e2e/la-rebeca-comfamiliar.spec.ts tests/e2e/integrated-mobility.spec.ts tests/e2e/collision-pilots.spec.ts tests/e2e/visual-mobility.spec.ts
node scripts/evidence/circunvalar-corridor/drives.mjs --label despues
```

Resultados observados: ver la sección "Verificación" del README de evidencia.
