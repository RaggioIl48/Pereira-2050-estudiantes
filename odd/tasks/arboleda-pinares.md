# Arboleda–Pinares streetscape
Branch `codex/pereira-2050-arboleda-pinares`, base `1213dca`. Local review delivery.
Verification uses Vitest, Playwright and matched production captures.

## Specs

- S1. “Crea rama y worktree independientes desde `1213dca`.” “No modifiques el trabajo de los otros agentes ni integres la rama de rendimiento.”
- S2. “Reconstruye las primeras dos o tres manzanas conectadas en dirección a Pinares, desde el sector de Parque Arboleda.” “Determina los límites exactos con GIS y documenta los IDs de edificios y calles.” “Antes de comenzar, comprueba que las manzanas seleccionadas no coincidan con el alcance activo de Gemini.”
- S3. “No inventes detalles arquitectónicos específicos.” “Objetivo orientativo: 8–12 fachadas características en dos o tres manzanas. Ajusta el alcance si las referencias disponibles no permiten hacerlo con calidad.”
- S4. “Reutiliza” `FacadeSpec`, perfiles, materiales, geometrías, capturas y huellas OSM. “No modifiques el motor vial, la física ni el sistema global de terreno.”
- S5. “La nueva zona debe poder visualizarse dentro de la aplicación y ser compatible con las funcionalidades existentes de edición.” “Compara dos o tres cámaras equivalentes antes/después.”
- S6. “Ejecuta TypeScript, ESLint, build, pruebas focalizadas y E2E relevantes.” Entrega capturas, fuentes Blender cuando corresponda, métricas, pendientes, commit y handoff. “No hagas merge ni push.”

## Tasks

- [x] T1 · S1–S6 · Inline · Delivered both street fronts, proof and handoff in the `feat(pinares)` commit that contains this entry.

## Log

### L1 — Original request

# PEREIRA 2050 — RECONSTRUCCIÓN URBANA DE CIRCUNVALAR HACIA PINARES

Actúa como ingeniero principal de reconstrucción urbana 3D, especialista en GIS, Blender 5.2, Three.js r160, React Three Fiber y arquitectura procedural.

Modelo: Codex Sol 6.2, razonamiento High.

## MISIÓN

Construir una nueva extensión visual reconocible de Pereira 2050.

Parque Arboleda comienza a parecerse considerablemente a la realidad. Quiero extender ese nivel de fidelidad hacia las primeras manzanas de Pinares, más allá de Parque Arboleda, siguiendo la Avenida Circunvalar.

No quiero únicamente investigaciones ni recomendaciones: debes producir edificios, fachadas y entorno urbano funcional dentro del simulador.

## BASE Y TRABAJO PARALELO

Base consolidada:

`codex/pereira-2050-circunvalar-final` @ `1213dca`

Optimización completada, pendiente de integrar:

`codex/pereira-2050-perf-render` @ `845c7c9`

Gemini Neon trabaja en paralelo en La Rebeca, Comfamiliar y las manzanas superiores del corredor.

Claude trabajará en Parque El Lago.

Crea rama y worktree independientes desde `1213dca`.

Verifica Git antes de empezar.

No modifiques el trabajo de los otros agentes ni integres la rama de rendimiento.

## ALCANCE GEOGRÁFICO

Reconstruye las primeras dos o tres manzanas conectadas en dirección a Pinares, desde el sector de Parque Arboleda.

Determina los límites exactos con GIS y documenta los IDs de edificios y calles.

No reconstruyas La Rebeca ni Comfamiliar.

No vuelvas a modelar Parque Arboleda.

Antes de comenzar, comprueba que las manzanas seleccionadas no coincidan con el alcance activo de Gemini.

## INVESTIGACIÓN

Utiliza referencias verificables:

- Fotografías reales.
- OpenStreetMap.
- Datos GIS existentes.
- Imágenes de edificios y fachadas.
- Alturas aproximadas justificadas.
- Pendientes y accesos visibles.

No inventes detalles arquitectónicos específicos.

Limita la investigación a lo necesario para conseguir una reconstrucción reconocible desde la calle.

## PRODUCCIÓN

Reutiliza:

- `FacadeSpec`.
- Perfiles de fachadas existentes.
- Materiales y geometrías compartidas.
- Instancing y batching.
- Scripts Blender.
- Herramientas existentes de capturas.
- Datos GIS y huellas OSM.

Trabaja con tres niveles:

A. Edificio singular: modelo propio si es necesario.

B. Fachada característica: geometría paramétrica fiel a referencias.

C. Edificio secundario: volumen y materiales coherentes, con detalle simplificado.

Prioriza los niveles B y C.

Objetivo orientativo: 8–12 fachadas características en dos o tres manzanas. Ajusta el alcance si las referencias disponibles no permiten hacerlo con calidad.

No modeles interiores.

No desarrolles un motor nuevo ni un generador universal de edificios.

## CARRETERAS Y ENTORNO

Verifica visualmente la relación entre las fachadas, aceras, accesos y la Circunvalar.

Puedes construir mobiliario y elementos urbanos locales.

No modifiques el motor vial, la física ni el sistema global de terreno.

Documenta cualquier error vial que requiera una intervención independiente.

## IMPLEMENTACIÓN

Crea modelos y módulos propios para esta microzona.

Mantén los cambios en archivos compartidos al mínimo indispensable para registrar y visualizar el sector en tu worktree.

No alteres APIs centrales ni contratos utilizados por Neon.

La nueva zona debe poder visualizarse dentro de la aplicación y ser compatible con las funcionalidades existentes de edición.

## RENDIMIENTO

Reutiliza geometrías y materiales.

Respeta el culling y LOD disponibles en la base.

No generes cientos de draw calls adicionales por detalles repetitivos.

Compara dos o tres cámaras equivalentes antes/después.

Si el coste visual es elevado, optimiza sin eliminar las características que permiten reconocer el lugar.

## VALIDACIÓN

Ejecuta TypeScript, ESLint, build, pruebas focalizadas y E2E relevantes.

Verifica:

- Fachadas visibles.
- Edificios correctamente posicionados.
- Ausencia de duplicados.
- Cimentaciones.
- Compatibilidad con conducción.
- Compatibilidad con cámara y colisiones.
- Edición y persistencia v3.

## ENTREGA

Quiero:

1. Nuevas manzanas modeladas e integradas en tu rama.
2. Fachadas reconocibles.
3. Capturas con referencias reales.
4. Modelos y fuentes Blender cuando corresponda.
5. Pruebas.
6. Métricas.
7. Rama y commit.
8. Problemas pendientes.
9. Handoff para integración futura.

No hagas merge ni push.

No modifiques los worktrees de Neon, Claude ni la rama de rendimiento.

Al terminar, detente para revisión.

### L2 — 2026-12-02

- Found the requested revisions in the local integration repository, where Gemini's separate `5959969` handoff identifies the 15 building IDs of its three upper blocks.
- Selected the two street faces southwest of Arboleda around `949082605`. Their new frontage IDs are disjoint from Gemini's. Existing Arboleda styling on `1572405449` is excluded.
- April/March 2024 panoramas and the operator photo support Villa Italia, Pin Bar and Club del Comercio. Secondary masses use the same catalog IDs and conservative detail. Road/terrain remain base dependencies.

### L3 — Verification and delivery

- Observed RED for the missing zone and default Club height, followed by 15 passing focused tests. TypeScript, ESLint and production build passed.
- Blender 5.2.2 generated the editable source and runtime GLB. Street inspection corrected the apron tessellation, Villa Italia footing and the Pin Bar arcade profile.
- Playwright verified the new frontage and v3 round trip. Two existing camera scenarios passed. Three matched production poses showed 19–30 additional draw calls.
- Native review preflight reported `immutable_review_transport_unsupported`. The local branch is ready for user review and integration remains pending.
