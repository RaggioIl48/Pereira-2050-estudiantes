# Encargo CIRCUNVALAR-1 — Calidad urbana de la Avenida Circunvalar e Invico

**Revisor:** Claude Code · **Fecha:** 16/11/2026
**Depende de:** ZONAS-0 integrada y revisada (la zona es una entrada de `ZONES`).
**Se divide en dos tarjetas secuenciales** con superficies disjuntas, porque mezclan geometría (Codex) y modelado (Antigravity):

| Tarjeta | Agente | Tamaño | Qué |
|---|---|---|---|
| CIRCUNVALAR-1a | Codex | M | Registro de zona, andenes continuos, separador y topografía del corredor |
| CIRCUNVALAR-1b | Antigravity | M | Edificios singulares, vegetación del separador y mobiliario |

1b empieza cuando 1a esté revisada. Si el usuario quiere solaparlas, cada una va en su worktree (ver `handoffs/2026-11-16-plan-ejecucion-agentes.md`).

**Lectura obligatoria para ambas:** `AGENTS.md`, `handoffs/STATE.md`, `docs/roadmap/PROTOCOLO-AGENTES.md`, `docs/GUIA-VISUAL-PEREIRA-2050.md` completa, `handoffs/2026-11-16-ZONAS-0-encargo.md` §5.

## Datos actuales (comprobados el 16/11/2026 en `public/data/pereira-ampliada/world.json`)

- 27 tramos con etiqueta «Avenida Circunvalar», unos 1.549 m en total, entre x 442–1.807 y z 615–896 (marco local: x este, z sur, metros, origen en la plaza).
- `bld_osm_w547107825` «Edificio Invico», residencial, centro aproximado (479, 655), altura 9 m **estimada** (`heightSource: default`).
- A menos de 250 m de Invico hay 495 edificios. Con etiqueta OSM: Movich Pereira, Pinares Plaza, Rocadero, Aviatur, Capitol, C.C. Marbella, Cruz Roja Seccional Risaralda (escrito «Risararalda» en OSM).
- En toda la ciudad, 27.954 de 38.180 edificios usan altura estimada.

## Investigación necesaria (común, la hace 1a y la amplía 1b)

`docs/evidence/G1/CIRCUNVALAR-1/REFERENCIAS.md`, con fuente y fecha por dato:
- Tramo que se representa: desde qué calle hasta cuál, con la sección típica (calzadas, separador, andenes, ciclorruta si existe) tomada de fuentes públicas, fotografías con licencia libre o enlazadas, y OSM.
- Para cada edificio singular: nombre verificado, número de pisos observado, uso y materiales visibles. **Corregir o anotar** las etiquetas OSM dudosas en lugar de repetirlas. Un nombre sin fuente no se pone.
- Topografía: la Circunvalar va por la ladera; contrastar el terreno del proyecto (`terrain.bin`) con al menos una fuente de elevación pública. Registrar la diferencia.
- Especies de árboles del separador si hay fuente; si no, se usan las variantes existentes y se dice.

---

## CIRCUNVALAR-1a — Corredor (Codex)

### Archivos autorizados
- `src/domain/world/zones.ts` (solo la entrada `circunvalar`)
- `src/domain/world/streetSection.ts` (nuevo: sección de calle derivada de la vía)
- `src/scene/geometry/streetSection/**` (nuevo: malla de andenes, sardineles y separador)
- `src/scene/StreetSectionLayer.tsx` (nuevo) y su montaje en `src/scene/SceneContents.tsx` (una línea, detrás de un interruptor de calidad `?sidewalks`)
- `src/scene/rendering/renderQuality.ts` (solo añadir el interruptor `sidewalks`)
- `src/domain/terrainConditioning.ts` (solo para asentar andenes y separador en el corredor)
- `tests/unit/domain/streetSection.test.ts` (nuevo), `tests/unit/domain/zones.test.ts`, `tests/unit/scene/rendering.test.ts`
- `docs/evidence/G1/CIRCUNVALAR-1/**`, `docs/LIMITATIONS.md`, `docs/MANUAL_TESTS.md`, `handoffs/<fecha>-CIRCUNVALAR-1a-resumen.md`, `handoffs/STATE.md`

### Contrato
- `streetSection(road, attributes?)` en dominio puro devuelve bandas ordenadas de izquierda a derecha (`carriageway`, `median`, `curb`, `sidewalk`) con anchos en metros. Valores por defecto según el tipo de vía; la Circunvalar los toma de `REFERENCIAS.md`.
- La malla se deriva de los nodos de la vía. Mover un nodo regenera andén y separador (regla 9 de `AGENTS.md`).
- Materiales `Sidewalk_`, `Curb_`, `Grass_` de la biblioteca; UV en metros.
- El generador es **reutilizable**: es la «sección de calle continua» que falta en toda la ciudad (guía §16). Esta tarjeta solo la activa en la zona Circunvalar; extenderla a otras vías es otra tarjeta.
- Entrada de zona con `centre: { kind: "point" }` citado, radios propios y `streetLife` solo de calles.

### Pruebas (primero, en rojo)
- Las bandas suman el ancho total de la sección y no se solapan.
- Mover un nodo mueve la malla del andén, y deshacer la restaura idéntica.
- Ningún andén atraviesa una huella de edificio (margen 0,3 m).
- Pendiente transversal del andén ≤ 2 % sobre el terreno acondicionado.
- `?sidewalks=0` no monta la capa; `?quality=low` la apaga.

---

## CIRCUNVALAR-1b — Edificios y vegetación (Antigravity)

### Archivos autorizados
- `art/zones/circunvalar/**` (scripts de Blender, uno por hito, patrón de `art/plaza-bolivar/build_cathedral_unity_port.py`)
- `public/models/zones/circunvalar/**` (GLB generados, como máximo 2 MB y 25.000 triángulos cada uno)
- `src/domain/world/zones.ts` (solo `landmarks` y `buildingSpecs` de la entrada `circunvalar`)
- `art/props/build_street_props.py` y `public/models/props/street-props.glb` **solo para añadir** variantes (por ejemplo, árbol del separador); sin cambiar las existentes
- `src/domain/world/streetLife.ts` (solo `PROP_VARIANTS` si se añaden variantes)
- `tests/unit/domain/zones.test.ts`, `tests/unit/domain/streetLife.test.ts`
- `docs/evidence/G1/CIRCUNVALAR-1/**`, `docs/MANUAL_TESTS.md`, `handoffs/<fecha>-CIRCUNVALAR-1b-resumen.md`, `handoffs/STATE.md`

### Contrato
- Como máximo tres hitos modelados en Blender, elegidos por reconocibilidad y con fuente (el Edificio Invico, si la investigación lo confirma, es candidato natural). El resto, con el kit de fachadas y `buildingSpecs` (arquetipo y altura observada).
- Cada hito es un `ZoneLandmark` sobre su `Building` editable, con `LandmarkModelSpec` medido de la huella. Mover, girar, redimensionar o demoler el edificio afecta al modelo.
- Alturas: si hay pisos observados, `heightEvidence: "observed"`; nunca subir una altura sin fuente.
- Variantes de objetos nuevas con nombre `prop:<tipo>:<variante>` y semilla fija.

### Pruebas (primero, en rojo)
- Cada hito: colocación con datos por defecto y tras editar tamaño y rotación (patrón `cathedralModel.test.ts`).
- Los `buildingSpecs` de la zona dan nivel 2 a sus edificios.
- Conteo exacto de objetos urbanos en la zona y ninguno dentro de edificios ni calzadas.
- Las 368 instancias de la plaza no cambian (la plaza no se toca).

---

## Hecho si (ambas)

- Lista común de terminado; E2E en verde; capturas versionadas restauradas.
- Cámaras fijas registradas **antes** de cambiar nada en `docs/evidence/G1/CIRCUNVALAR-1/cameras.json`: peatonal en el andén frente a Invico, oblicua del corredor y aérea. Comparación antes y después con `visual-port.mjs --zone circunvalar --out docs/evidence/G1/CIRCUNVALAR-1`.
- A/B alternado de tres rondas en la oblicua del corredor y repetido en la plaza: la plaza no empeora y el corredor está dentro del presupuesto.
- `REFERENCIAS.md` y limitaciones de la zona.
- Fila en `docs/MANUAL_TESTS.md` pendiente de revisión del usuario.

## Prompt para pegar (cambiar `<1a|1b>` y el agente)

```text
Proyecto Pereira 3D. Eres <Codex|Antigravity>, implementador de CIRCUNVALAR-<1a|1b>.
Lee handoffs/STATE.md (si el turno o el lote no coinciden, detente), AGENTS.md, docs/roadmap/PROTOCOLO-AGENTES.md, docs/GUIA-VISUAL-PEREIRA-2050.md, handoffs/2026-11-16-ZONAS-0-encargo.md §5 y handoffs/2026-11-16-CIRCUNVALAR-1-encargo.md.
Haz primero la investigación y registra las cámaras y capturas "antes". Pruebas en rojo antes del código. Trabaja solo en los archivos de tu tarjeta. No inventes nombres, alturas ni medidas: cita la fuente o márcalo como estimado.
Restaura docs/evidence tras las E2E. Termina con resumen, evidencia y STATE.md con Turno activo = Claude Code.
```
