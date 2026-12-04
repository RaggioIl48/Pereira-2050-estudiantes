# Evidencia Visual y QA — Identidad Ciudad Victoria (`CIUDAD-VICTORIA-2`)

- **Rama:** `gemini/ciudad-victoria-identidad` (derivada de `a624352`)
- **Alcance honesto:** Demostración comparativa aislada en **Three.js `r160`** (WebGL headless en Chromium `--use-gl=angle --use-angle=d3d11`) y renders de estudio en **Blender 5.2.2 LTS EEVEE**. **No se modificaron** `src/`, `tests/`, `public/data/`, `RoadsLayer.tsx`, perfiles de elevación, conducción, tráfico, persistencia ni herramientas de edición.
- **Modo `Antes`:** Reconstruido fielmente extrayendo en memoria los 3 GLB originales de `a624352` (`lucy-tejada.glb`, `centro-comercial-victoria.glb`, `estacion-victoria.glb`), el bloque genérico `9 m` en Torre Central (`bld_osm_w483566203`) y la plaza plana pintada según `Ground.tsx`.
- **Modo `Después`:** Nuestros 4 hitos nuevos/mejorados + `plaza-civica-ciudad-victoria.glb` + **50 instancias reutilizadas** de `public/models/urban-elements/*.glb` y `public/models/props/street-props.glb` + vehículos de `public/models/vehicles/*.glb` + texturas PBR reales de `public/textures/`.

---

## Índice de Evidencias (`docs/evidence/G1/CIUDAD-VICTORIA-2/`)

| Archivo | Descripción |
|---|---|
| [01-aerea-oblicua-antes.png](01-aerea-oblicua-antes.png) | Vista aérea oblicua estado base `a624352`. |
| [02-aerea-oblicua-despues.png](02-aerea-oblicua-despues.png) | Vista aérea oblicua propuesta con los 4 hitos, Plaza Cívica y mobiliario reutilizado. |
| [03-comparativa-aerea-ab.png](03-comparativa-aerea-ab.png) | Comparativa lado a lado Antes vs. Después (vista aérea oblicua). |
| [04-aerea-cenital-despues.png](04-aerea-cenital-despues.png) | Vista aérea cenital: cubiertas (terracota Lucy Tejada, bóveda Victoria Plaza, Torre Central 10p), gradas y espejo de agua. |
| [05-peatonal-plaza-lucy-antes.png](05-peatonal-plaza-lucy-antes.png) | Vista peatonal base `a624352` hacia Lucy Tejada sobre plaza plana. |
| [06-peatonal-plaza-lucy-despues.png](06-peatonal-plaza-lucy-despues.png) | Vista peatonal propuesta: gradas lineales, 6 astas de banderas, palmas, Estación Megabús y Lucy Tejada. |
| [07-comparativa-peatonal-lucy-ab.png](07-comparativa-peatonal-lucy-ab.png) | Comparativa peatonal Antes vs. Después hacia Lucy Tejada y Estación Megabús. |
| [08-peatonal-calle17-torre-victoria-antes.png](08-peatonal-calle17-torre-victoria-antes.png) | Vista peatonal base `a624352` mirando hacia Calle 17 (Torre Central `9 m` y Victoria beige). |
| [09-peatonal-calle17-torre-victoria-despues.png](09-peatonal-calle17-torre-victoria-despues.png) | Vista peatonal propuesta mirando hacia Calle 17: Torre Central 10 pisos, Victoria Plaza blanco/azul/rojo y guayacanes. |
| [10-comparativa-peatonal-torre-victoria-ab.png](10-comparativa-peatonal-torre-victoria-ab.png) | Comparativa peatonal Antes vs. Después hacia Calle 17 (Torre Central y Victoria Plaza). |
| [11-identificacion-hitos-anotada.png](11-identificacion-hitos-anotada.png) | Vista aérea anotada identificando los 4 hitos mejorados/nuevos y el espacio público de la Plaza Cívica. |
| [12-comparacion-referencias-reales.png](12-comparacion-referencias-reales.png) | Tablero comparativo documental contra fotografías Wikimedia Commons (CC BY-SA / Dominio Público). |
| [13-hitos-estudio-blender.png](13-hitos-estudio-blender.png) | Render de estudio EEVEE 2×2 de los 4 hitos en Blender 5.2.2 LTS. |

---

## Métricas de Validación Three.js `r160`

- **Validador independiente:** `node scripts/ciudad-victoria/validate-ciudad-victoria.mjs` → **PASS (`0` errores)**.
- **Total de triángulos nuevos/mejorados (5 GLBs):** **`9,356` triángulos** (`lucy-tejada`: `1,672`; `torre-central`: `1,260`; `centro-comercial-victoria`: `1,744`; `estacion-victoria`: `2,192`; `plaza-civica-ciudad-victoria`: `2,488`).
- **Peso en disco (5 GLBs):** `652.8 KB` acumulados (`94.9 KB`–`186.8 KB` cada uno, `0` imágenes incrustadas, `0` extensiones glTF).
- **Escena WebGL comparativa completa (`02-aerea-oblicua-despues.png`):** `24` GLBs cargados simultáneamente (hitos + plaza + `urban-elements` + `street-props` + vehículos), `0` errores de consola o WebGL (`webgl-metrics.json`).

## Créditos de Fotografías de Referencia (`12-comparacion-referencias-reales.png`)

1. *Lucy Tejada Cultural Center, Pereira, Colombia.JPG* — Yussef90 (Dominio Público), Wikimedia Commons.
2. *Centro de la ciudad de Pereira.JPG* — Alexander Hidalgo (CC BY-SA 4.0), Wikimedia Commons.
3. *Ciudad Victoria.JPG* — Alexander Hidalgo (CC BY-SA 4.0), Wikimedia Commons.
4. *Ciudad Victoria - Lucy tejada - panoramio.jpg* — Julio Cesar Velasque… (CC BY-SA 3.0), Wikimedia Commons.
