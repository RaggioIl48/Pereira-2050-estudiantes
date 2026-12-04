# Encargo CIUDAD-VICTORIA-1 — Edificios emblemáticos y espacio público de Ciudad Victoria

**Agente recomendado:** Antigravity (zona pequeña, modelado e integración de elementos urbanos) · **Tamaño:** M · **Revisor:** Claude Code · **Fecha:** 16/11/2026
**Depende de:** ZONAS-0 integrada y revisada. La investigación (sección 3) **sí puede empezar antes**, en modo solo lectura, porque no toca el repositorio salvo su carpeta de evidencia.
**Lectura obligatoria:** `AGENTS.md`, `handoffs/STATE.md`, `docs/roadmap/PROTOCOLO-AGENTES.md`, `docs/GUIA-VISUAL-PEREIRA-2050.md` completa (sobre todo §8 Blender y §9 objetos), `handoffs/2026-11-16-ZONAS-0-encargo.md` §5.

## 1. Datos actuales (comprobados el 16/11/2026 en `public/data/pereira-ampliada/world.json`)

Marco local: x este, z sur, metros, origen en la Plaza de Bolívar.

| Id | Etiqueta OSM | Tipo | Centro aprox. | Altura |
|---|---|---|---|---|
| `area_osm_r6038771` | Plaza Ciudad Victoria | plaza | (244, 336) | — |
| `area_osm_w1569769851` | Plaza Ciudad Victoria | plaza | (247, 333) | — |
| `bld_osm_w132158834` | Éxito | comercial | (361, 338) | 12 m estimada |
| `bld_osm_r7428557` | Victoria | institucional | (261, 266) | 12 m estimada |
| — | Centro Cultural Lucy Tejada | otro | a < 250 m | estimada |
| — | Sala Estrecha | institucional | a < 250 m | por niveles OSM |
| — | Iglesia San José | religioso | a < 250 m | por niveles OSM |

Hay 427 edificios a menos de 250 m. Dos áreas con la misma etiqueta de plaza: hay que verificar cuál es la correcta o si se solapan. Lo mismo con «Victoria»: la etiqueta no dice qué edificio es.

## 2. Objetivo

Representar con fidelidad razonable los edificios y espacios públicos principales de Ciudad Victoria, **incluido el Éxito si la investigación confirma que está en esa ubicación**, como recursos reutilizables ligados a los datos editables. No es cartografía oficial.

## 3. Investigación necesaria (antes de modelar)

En `docs/evidence/G1/CIUDAD-VICTORIA-1/REFERENCIAS.md`, con fuente y fecha de consulta por dato:

1. **Delimitación** del espacio público de Ciudad Victoria (plaza, explanadas, accesos) y cuál de las dos áreas OSM lo representa.
2. **Éxito:** confirmar con dos fuentes que el almacén está en la huella `bld_osm_w132158834`. Si no corresponde, no se modela como Éxito: se informa y se propone la huella correcta con evidencia.
3. **«Victoria» institucional** (`bld_osm_r7428557`): identificar qué edificio es. Si no se puede, queda con el kit de fachadas y la etiqueta OSM sin inventar.
4. **Inventario de hasta 6 edificios o elementos emblemáticos** con nombre, pisos observados, materiales y colores visibles, y fotografías con licencia libre o solo enlazadas.
5. Nada de logotipos ni marcas comerciales en las texturas o la geometría. El Éxito se representa como edificio (volumen, fachada, cubiertas, accesos), **sin su marca**, para no imitar la identidad de una empresa.
6. Cada dato se clasifica como observado, derivado o estimado.

## 4. Archivos autorizados

- `art/zones/ciudad-victoria/**` (un script de Blender por hito, patrón `art/plaza-bolivar/build_cathedral_unity_port.py`)
- `public/models/zones/ciudad-victoria/**` (GLB: como máximo 2 MB y 25.000 triángulos cada uno; en total, 6 MB para la zona)
- `src/domain/world/zones.ts` (solo la entrada `ciudad-victoria`)
- `art/props/build_street_props.py` y `public/models/props/street-props.glb` **solo para añadir** variantes; `src/domain/world/streetLife.ts` solo `PROP_VARIANTS`
- `tests/unit/domain/zones.test.ts`, `tests/unit/scene/landmarks.test.ts` (nuevo), `tests/unit/domain/streetLife.test.ts`
- `docs/evidence/G1/CIUDAD-VICTORIA-1/**`, `docs/LIMITATIONS.md`, `docs/MANUAL_TESTS.md`, `handoffs/<fecha>-CIUDAD-VICTORIA-1-resumen.md`, `handoffs/STATE.md`

Prohibido: cambiar el kit de fachadas, los materiales de la biblioteca, el sol, el posproceso, el esquema o los datos. Si un hito necesita un tipo de material nuevo, se detiene y lo pide al arquitecto.

## 5. Contrato

- Entrada `ciudad-victoria` en `ZONES`, con `centre: { kind: "area", areaId: <área elegida en §3.1> }`, radios propios (propuesta inicial: 90 m completo y 140 m intermedio), `streetLife` con `plazaAreaId` si la plaza tiene mobiliario documentado.
- Hitos como `ZoneLandmark` sobre su `Building` editable, con `LandmarkModelSpec` medido de la huella (referencias, rotación de la fachada a `+Z`, desplazamiento). **El edificio sigue siendo dato:** moverlo, girarlo, redimensionarlo o demolerlo afecta al modelo.
- Los hitos son **recursos reutilizables**: cada GLB vale por sí mismo, sin depender de coordenadas de la zona. La colocación vive en `zones.ts`, no en el GLB.
- Materiales `Kind_RRGGBB` de la biblioteca, sin imágenes embebidas. Script de Blender reproducible y con línea JSON de estadísticas (triángulos, bytes, tamaño).
- Edificios no modelados: kit de fachadas con `buildingSpecs` donde haya pisos observados.

## 6. Pruebas (primero, en rojo)

- Por cada hito: colocación con datos por defecto, tras editar ancho, fondo, alto y rotación, y quitado al demoler.
- La zona resuelve su centro con los dos conjuntos de datos, o se omite sin error si el área no existe.
- Conteo exacto de edificios de nivel 2 y 1 en la zona, y de objetos urbanos.
- La plaza de Bolívar conserva sus 368 instancias y sus 51 + 142 edificios detallados.
- Ningún objeto urbano dentro de edificios ni calzadas.

## 7. Hecho si

- Lista común de terminado; E2E en verde; capturas versionadas restauradas.
- Cámaras fijas registradas **antes** de cambiar nada (`docs/evidence/G1/CIUDAD-VICTORIA-1/cameras.json`): peatonal en la plaza, peatonal frente al Éxito (si se confirma), oblicua y aérea. Comparación antes y después compuesta.
- A/B alternado en la oblicua de la zona y en la plaza de Bolívar, dentro del presupuesto.
- `REFERENCIAS.md` y limitaciones completos.
- Fila en `docs/MANUAL_TESTS.md` pendiente de revisión del usuario. **No declarar aceptación visual.**

## 8. Prompt para pegar a Antigravity

```text
Proyecto Pereira 3D. Eres Antigravity, implementador de CIUDAD-VICTORIA-1.
Lee handoffs/STATE.md (si el turno no es Antigravity o el lote no es CIUDAD-VICTORIA-1, detente), AGENTS.md, docs/roadmap/PROTOCOLO-AGENTES.md, docs/GUIA-VISUAL-PEREIRA-2050.md completa, handoffs/2026-11-16-ZONAS-0-encargo.md §5 y handoffs/2026-11-16-CIUDAD-VICTORIA-1-encargo.md.
Primero la investigación de la sección 3: confirma con fuentes dónde está el Éxito y qué es "Victoria". No modeles logotipos ni marcas. Registra cámaras y capturas "antes". Pruebas en rojo antes del código. Trabaja solo en los archivos de la sección 4.
Los modelos van sobre los edificios editables y los siguen al editarlos. Restaura docs/evidence tras las E2E. Termina con resumen, evidencia y STATE.md con Turno activo = Claude Code.
```
