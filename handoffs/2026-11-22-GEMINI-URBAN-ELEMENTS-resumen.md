# Resumen de entrega para integrador — Biblioteca de Elementos Urbanos (`gemini/urban-elements`)

**Fecha:** 2026-11-22  
**Rama / Worktree:** `gemini/urban-elements` en `.worktrees/gemini-urban-elements` (desde `892f9cb` / `integration/pereira-2050`)  
**Alcance:** Paquete de 23 activos urbanos ligeros en 6 categorías (paraderos, semáforos/señales, árboles de Pereira, luminarias, mobiliario básico no duplicado y elementos comerciales genéricos), con fuentes `.blend`, texturas PNG embebidas, catálogo JSON, capturas EEVEE y validador Three.js `r160`.  
**Nota de Blender MCP:** No hubo servidor Blender MCP conectado en esta sesión (puerto `9876` cerrado); toda la producción y renderizado se ejecutó de forma determinista y secuencial en Blender `5.2.2 LTS` headless.

---

## 1. Commits por paquete en `gemini/urban-elements`

| Orden | Commit | Alcance |
|---|---|---|
| 1 | `c95fb7d` | Infraestructura (`textures.py`, `materials.py`, `geometry_utils.py`, `studio_render.py`, `build_urban_elements.py`) + Paquete 1: `paradero-barrial-poste`, `paradero-avenida-cubierto`. |
| 2 | `51043a0` | Paquete 2: `semaforo-vehicular-poste`, `semaforo-avenida-mensula`, `semaforo-peatonal-cruce`, `senal-pare-octagonal`, `senal-preventiva-cruce`, `senal-reglamentaria-velocidad`. |
| 3 | `5d6cfc8` | Paquete 3: `arbol-guayacan-amarillo`, `arbol-guayacan-rosado`, `arbol-urbano-alcorque`. |
| 4 | `bc7a181` | Paquete 4: `luminaria-residencial-brazo`, `luminaria-avenida-simple`, `luminaria-avenida-doble`. |
| 5 | `33f9b57` | Paquete 5: `punto-ecologico-reciclaje`, `cicloparqueadero-modular`, `jardinera-anden-compacta`, `baranda-peatonal-avenida`, `hidrante-urbano`. |
| 6 | `9137b14` | Paquete 6: `vitrina-comercial-modular`, `aviso-fachada-caja-luz`, `aviso-bandera-comercial`, `acceso-comercial-toldo` (libres de marcas comerciales). |
| 7 | `203c329` | Corrección de apoyo en base de tronco vertical (`min.y = 0.000 m`) para los dos guayacanes tras validación Three.js. |
| 8 | *(cierre actual)* | Showcase general (`pereira_urban_elements_showcase.blend`, `lineup-general-escala.png`), validador `validate-urban-elements.mjs`, `URBAN_ELEMENTS_LIBRARY.md` y este resumen. |

---

## 2. Resumen técnico para integración

1. **Cero duplicación comprobada:** se respetaron íntegros `street-props.glb` (bancas, bolardos simples, caneca simple, faroles coloniales/plaza, palmas y jardineras de plaza), `components-kit.glb`, `estacion-victoria.glb`, `bolivar-desnudo.glb` y `cathedral.glb`.
2. **Presupuesto ligero:** los 23 GLB suman **`11.968` triángulos** (`82`–`1.472` tris por modelo) y **`975,2 KB`** en disco (`10,7 KB`–`128,6 KB` por modelo), muy por debajo del límite `MAX_MODEL_BYTES = 10 MiB` de `src/persistence/modelAsset.ts`.
3. **Compatibilidad estricta Core glTF 2.0:** `extensionsUsed = []`, `extensionsRequired = []` (cero Draco, Meshopt, KTX2, Clearcoat, Transmission, Sheen o `Emission Strength > 1.0`), `0` URIs externos y materiales `Kind_RRGGBB` compatibles con `src/scene/materials/surfaceMaterials.ts`.
4. **Orientación `+Z` y pivotes:**
   - Todos los elementos miran hacia **`+Z`** (`+Y` arriba). Al mezclar con `street-props.glb` (frente `+X`), rotar `rotation.y = heading - Math.PI / 2`.
   - **`semaforo-avenida-mensula`** y **luminarias** usan pivote `ground_pole_base` (poste centrado en `(0, 0, 0)` sobre andén/separador; ménsula semafórica proyecta hacia `-X` sobre calzada derecha y luminarias simples hacia `+Z`).
   - **Elementos comerciales** (`vitrina-comercial-modular`, `acceso-comercial-toldo`, `aviso-*`) tienen su plano trasero de acople exactamente en `min.z = 0.000 m` proyectando hacia `+Z`.
5. **Semáforos listos para control de tráfico:** nodos hijos independientes `light_red`, `light_amber`, `light_green` (y `light_ped_stop`, `light_ped_walk` en el peatonal) separados de `pole_structure`.
6. **Materiales con PNG embebido:** si el integrador pasa `applySurfaceMaterials()` sobre las mallas cargadas, debe omitir materiales que ya traigan `.map` / `.emissiveMap` para conservar las texturas de señalización (`PARE`, `30`, rutas, íconos peatonales y avisos).

---

## 3. Verificación y aislamiento del repositorio

- **`node scripts/urban-elements/validate-urban-elements.mjs` (`three@0.160.0` `GLTFLoader`):** **PASS** (`23/23 PASS`, `ERRORS: 0`, `VERDICT: PASS`). Verifica cabecera/chunks `inspectGlb`, materiales `Kind_RRGGBB`, PNG embebidos, `Box3` métrico, pivotes exactos (`min.y = 0.000`, `min.z = 0.000` en comerciales, proyección `-X` / `+Z`), aislamiento de nodos de luces y presencia en disco de todos los `.blend` y capturas.
- **Inspección visual EEVEE (`1280 × 720`, 8 capturas):** `docs/evidence/G1/URBAN-ELEMENTS-1/`.
- **Archivos protegidos e intactos (verificado en validador):** `0` cambios en `src/**`, `tests/**`, `handoffs/STATE.md`, `.gitignore`, `public/models/props/street-props.glb` (`ed2d3a0eb254dd...`), `public/models/plaza-bolivar/bolivar-desnudo.glb` (`8ab1891b8415d0...`), `public/models/modular-buildings/components-kit.glb` (`80e8b930b57944...`), `public/models/zones/**` y el checkout principal.

---

## 4. Rutas de entrega

- **Catálogo maestro y GLB:** `public/models/urban-elements/catalog.json`, `public/models/urban-elements/materials-library.json`, `public/models/urban-elements/*.glb`
- **Fuentes Blender, scripts y PNG:** `art/urban-elements/` (`blend/*.blend`, `textures/*.png`, `*.py`)
- **Ficha técnica:** `docs/assets/URBAN_ELEMENTS_LIBRARY.md`
- **Evidencia visual:** `docs/evidence/G1/URBAN-ELEMENTS-1/`
- **Validador de carga:** `scripts/urban-elements/validate-urban-elements.mjs`
