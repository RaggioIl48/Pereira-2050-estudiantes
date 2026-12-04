# Pereira 2050 — Biblioteca de Edificios Modulares y Activos 3D

**Fecha:** 2026-11-21  
**Rama:** `gemini/modular-buildings` (base `a409869`)  
**Motor destino:** Three.js `0.160.0` (`GLTFLoader`), React Three Fiber `8.17.10`  
**Herramienta de autoría:** Blender `5.2.2 LTS` mediante automatización Python (`bpy` / `bmesh` + `meshkit.py`, un solo proceso secuencial por corrida).  
**Estado de Blender MCP:** No había un servidor Blender MCP conectado ni disponible en esta sesión; toda la producción `.blend`, `.glb`, Geometry Nodes y renders EEVEE se ejecutó de forma reproducible por CLI headless de Blender `5.2.2 LTS`.

---

## 1. Familias arquitectónicas cubiertas

Definidas en [`art/modular-buildings/families.py`](../../art/modular-buildings/families.py) y expuestas en [`public/models/modular-buildings/catalog.json`](../../public/models/modular-buildings/catalog.json) / [`src/domain/world/modularAssetCatalog.ts`](../../src/domain/world/modularAssetCatalog.ts):

| ID de familia | Nombre | Pisos | Altura ref. (m) | Ejes de variación | Estado |
|---|---|---|---:|---|---|
| `vivienda_ladrillo` | Vivienda de ladrillo (2–4 pisos) | 2–4 | 7.0 – 14.5 | Muro, carpintería, teja, balcón | **Lista** (`mod_vivienda_ladrillo_3p`) |
| `comercial_locales` | Edificio comercial con locales en planta baja | 2–4 | 8.0 – 15.0 | Toldo/rótulo, fachada superior, vitrina | **Lista** (`mod_comercial_locales_3p`) |
| `concreto_moderno` | Edificio de concreto moderno | 4–6 | 14.0 – 22.0 | Tono de concreto, vidrio, quiebrasoles | **Lista** (`mod_concreto_moderno_5p`) |
| `residencial_altura` | Edificio residencial de mayor altura | 7–12 | 22.0 – 40.0 | Número de pisos, tono de muro, balcones | **Plantilla lista** (`build_residencial_altura`) |
| `institucional_moderna` | Fachada institucional moderna | 3–6 | 11.0 – 22.0 | Módulos de pórtico, piedra/concreto, quiebrasoles | **Plantilla lista** (`build_institucional_moderna`) |

---

## 2. Componentes arquitectónicos reutilizables y Geometry Nodes

Fuente editable: [`art/modular-buildings/components.py`](../../art/modular-buildings/components.py) → [`art/modular-buildings/blend/pereira_modular_kit.blend`](../../art/modular-buildings/blend/pereira_modular_kit.blend) y [`public/models/modular-buildings/components-kit.glb`](../../public/models/modular-buildings/components-kit.glb) (`780` triángulos, `81.800 B`, SHA-256 `80e8b930b57944f93490755c25638e56fd456bcd9d232b6c6e6de3b38618ba3b`).

1. `comp_window_vertical`: ventana vertical rehundida con antepecho, dintel, marco, parteluces y postigos opcionales.
2. `comp_window_horizontal`: ventanería horizontal corrida con repisa continua, parteluces metálicos y quiebrasoles verticales opcionales.
3. `comp_access_door`: puerta de acceso en planta baja con peldaño pétreo, hoja moldurada, montante vidriado y marquesina.
4. `comp_commercial_shopfront`: local comercial con zócalo de piedra, vitrina rehundida, banda de rótulo y toldo inclinado doble cara.
5. `comp_balcony_iron`: balcón republicano/tradicional con losa en voladizo, ménsulas inferiores y baranda metálica de barrotes.
6. `comp_balcony_glass`: balcón moderno con antepecho translúcido (`GlassRail_9db3ba`) y pasamanos metálico.
7. `comp_cornice_module`: banda horizontal / cornisa escalonada con dentículos y alero superior.
8. `comp_pitched_roof_cap`: remate de cubierta inclinada a cuatro aguas en teja de barro con alero y caballete.
9. `GN_Pereira_BayArray` (en `pereira_modular_kit.blend`, objeto auxiliar `Demo_GN_FacadeArray` oculto en render y excluido de GLB): árbol de Geometry Nodes compatible con Blender `5.2` para instanciar módulos de fachada por paso y conteo.

---

## 3. Biblioteca de materiales (`Kind_RRGGBB`)

Definida en [`art/modular-buildings/material_library.py`](../../art/modular-buildings/material_library.py), [`public/models/modular-buildings/materials-library.json`](../../public/models/modular-buildings/materials-library.json) y [`art/modular-buildings/blend/pereira_materials.blend`](../../art/modular-buildings/blend/pereira_materials.blend) (`35` presets etiquetados para Asset Browser). Todos los nombres siguen exactamente la convención `Kind_RRGGBB` de [`src/scene/materials/surfaceMaterials.ts`](../../src/scene/materials/surfaceMaterials.ts):

| Categoría | Prefijo `Kind` | Conjunto Poly Haven CC0 (`public/textures/`) | Repetición UV (m) | Notas técnicas |
|---|---|---|---:|---|
| Ladrillo | `Brick_*` | `red_brick_03` | `2.4` | UVs proyectadas en metros desde `meshkit.py` |
| Concreto | `Concrete_*` | `concrete_wall_008` | `3.2` | Cubre muros, losas, pilastras y quiebrasoles |
| Piedra | `Stone_*` | `concrete_wall_008` | `2.2` | Zócalos y peldaños de acceso |
| Pañete / Revoque | `Plaster_*` | `plastered_wall_04` | `3.0` | Niveles altos comerciales y variante republicana |
| Cubierta plana | `Roof_*` | `concrete_wall_008` | `4.0` | Losas impermeabilizadas de azotea |
| Teja de barro | `RoofTile_*` | `roof_tiles_14` | `2.6` | Cubiertas inclinadas |
| Vidrio / Baranda | `Glass_*`, `GlassLit_*`, `GlassRail_*` | Sin textura | — | `GlassRail` usa `Alpha = 0.32` (`BLEND`) y doble cara |
| Carpintería / Metal / Acento | `Wood_*`, `Metal_*`, `Paint_*`, `Awning_*` | Sin textura | — | `Awning` habilita doble cara; `Metal` `metalness = 0.85` |

---

## 4. Inventario verificado de edificios de ejemplo

Todos los activos cumplen pivote centrado en base (`minY = 0.0000 m`), frente orientado a `+Z` en glTF Y-up (`-Y` en Blender), cero imágenes incrustadas y cero extensiones requeridas (`Draco`/`Meshopt`/`KTX2` desactivados):

| ID | Familia | Dimensiones GLB `X × Y × Z` (m) | Triángulos | Vértices | Tamaño GLB | Variantes en catálogo | SHA-256 |
|---|---|---|---:|---:|---:|---:|---|
| `mod_vivienda_ladrillo_3p` | `vivienda_ladrillo` | `11.08 × 11.38 × 13.49` | `3.136` | `6.272` | `228.228 B` (`222.9 KB`) | 3 (`terracota_clasica`, `ladrillo_tostado`, `panete_republicano`) | `ba14650eef8c0f773426e50014423853d015621d66c05dd1d4e9babf9f6c46b7` |
| `mod_comercial_locales_3p` | `comercial_locales` | `14.58 × 12.93 × 13.57` | `2.772` | `5.550` | `203.848 B` (`199.1 KB`) | 3 (`centro_vino`, `carrera7_azul`, `galeria_verde`) | `6ca4610cb3342e9f08cca9229670e089cc3c8ffa7b37060973a7cdd4cec0e8ad` |
| `mod_concreto_moderno_5p` | `concreto_moderno` | `16.88 × 19.53 × 16.42` | `4.558` | `9.116` | `327.800 B` (`320.1 KB`) | 3 (`concreto_calido`, `corporativo_gris`, `moderno_ladrillo`) | `2081b9c9f884bef22d6e1095136a7f893dea71ccbd432176ec2c18b7c062c496` |

---

## 5. Matriz de compatibilidad e integración con el simulador

| Componente / Contrato del proyecto | Resultado de comprobación | Detalle |
|---|---|---|
| `inspectGlb` (`src/persistence/modelAsset.ts`) | **PASA** | GLB 2.0 válido, `203–328 KB` (muy por debajo de `10 MiB` y de `2 MB`), `1` nodo por edificio, sin URIs externas, sin Draco/Meshopt/KTX2. |
| `GLTFLoader` (`three@0.160.0`) y `loadBuildingModel` | **PASA** | Parseo real verificado tanto en Node (`validate-modular-catalog.mjs`) como en Vitest (`modularBuildingLoader.test.ts`); normalización a `[1,1,1]` con `min.y = 0`. |
| `surfaceMaterial` (`src/scene/materials/surfaceMaterials.ts`) | **PASA** | `applyModularVariantMaterials` mapea cada ranura y variante a materiales compartidos (`userData.shared = true`) con texturas CC0 y `disposeBuildingModel` intacto. |
| `schemaVersion: 2` y `ModelImport` / futuro `assignBuildingModel` (`HERR-15a`) | **Compatible sin cambios de esquema** | `createCatalogModelAsset` empaqueta cualquier GLB del catálogo en `ModelAsset` (`{ name, data }`) sin tocar `src/domain/types.ts`, `src/persistence/schema.ts` ni comandos existentes. |
| Bolívar Desnudo (`public/models/plaza-bolivar/bolivar-desnudo.glb`) | **Intacto** | SHA-256 verificado: `8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c`. |

### Propuesta de consumo para el Inspector (Opus / `AG-EDIT-2`) y Generador Urbano (Astra)

1. **Inspector de edificios (`src/domain/world/modularAssetCatalog.ts`):**
   - Consultar `MODULAR_ASSET_CATALOG.assets` para listar estilos y dimensiones sin acoplarse a Three.js.
   - Consultar `listEditableMaterials(asset, variantId)` para poblar selectores por ranura (`wall`, `roof`, `awning`, etc.) y `resolveVariantMaterials(asset, variantId, customOverrides)` para resolver el mapa de materiales finales.
2. **Carga en escena (`src/scene/modularBuildingLoader.ts`):**
   - Usar `loadModularCatalogAsset(asset, { variantId, customOverrides })` para render directo desde `public/models/modular-buildings/`, o `createCatalogModelAsset(asset, buffer)` cuando se asigne mediante `assignBuildingModel` (`HERR-15a`).
3. **Generador urbano (Astra):**
   - Usar `selectModularAssetForBuilding(MODULAR_ASSET_CATALOG, { type, family, targetHeightM, targetWidthM, targetDepthM, seed })` para escoger un activo base y una variante determinista por semilla de parcela.

---

## 6. Tareas identificadas para iteración visual directa con Gemini 4 Neon

Las siguientes ampliaciones requerirán criterio arquitectónico y revisión visual en render antes de integrarse:

1. **Generación de GLBs ejemplares para las familias 4 y 5 (`residencial_altura` 7–12 pisos e `institucional_moderna` 3–6 pisos):** ajustar proporciones de torre, basamento y acceso institucional en vistas comparativas antes de añadirlos a `catalog.json`.
2. **Variaciones geométricas adicionales de cubierta y esquina:** añadir variante de cubierta a dos aguas/mojinete tradicional pereirano para `vivienda_ladrillo` y módulo esquinero chaflanado para `comercial_locales`.
3. **Prueba integrada en escena viva con cámaras de `Pereira 2050`:** cuando el integrador habilite el catálogo en el inspector (`HERR-15a` + `AG-EDIT-2`), verificar iluminación real de `SceneEnvironment.tsx` + `GTAOPass` sobre los 3 edificios colocados en manzanas de contexto.
