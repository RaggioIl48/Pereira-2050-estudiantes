# Selección e integración del Bolívar Desnudo (modelo Gemini / Antigravity)

Evidencia de PLAZA-1 (Claude Code), 2026-11-20. Es una aproximación, no un levantamiento: las
medidas del monumento son estimadas (clase E) a partir de fotografías.

## 1. Inventario de GLB

| Archivo | Bytes | SHA-256 (12) | Triángulos | Materiales | Imágenes | Tamaño X × Y × Z (m) | Avance |
|---|---:|---|---:|---|---:|---|---|
| `public/…/bolivar-desnudo.glb` anterior (= `modelos/bolivar-desnudo.glb`, commit `8c5ba43`) | 367 164 | `4af90720a3a6` | 16 252 | Stone ×2, Bronze ×2 | 0 | 9,6 × 8,61 × 4,88 | +X |
| `modelos/bolivar-desnudo-ag/bolivar_desnudo.glb` (Gemini, **original intacto**) | 8 314 564 | `955493a43a3d` | 108 516 | `Mat_Bronce_Envejecido`, `Mat_Pedestal_Granito` | 6 JPEG 2048 px (2,49 MB) | 4,61 × 7,31 × 7,61 | **−Z** |
| `glb/ag-contract-25k.glb` (**integrado**) | 1 056 444 | `8ab1891b8415` | 24 516 | `Bronze_6e6046`, `Stone_b5b7bb` | 0 | 7,61 × 7,315 × 4,61 | +X |
| `glb/ag-contract-50k.glb` | 1 835 976 | `327cdda19590` | 48 513 | ídem | 0 | 7,61 × 7,31 × 4,61 | +X |
| `glb/ag-pbr-25k-1k.glb` | 2 199 136 | `4dfa61929ca7` | 24 516 | materiales propios | JPEG 1024 px | 7,61 × 7,315 × 4,61 | +X |

Hash completo del integrado: `8ab1891b8415d0428ae33be2d2fd4e94339bea7c654d87eca76f665bac41409c`.
Hash completo del original (igual antes y después de optimizar): `955493a43a3d7bac96ab070d9441fedfa104b6fbefe3d3591f3278dada647371`.
Datos completos: `inventario-glb.json`, `inventario-optimizados.json`, `glb/optimize-report.json`.

Validación del original: encabezado glTF 2.0 binario válido, sin `extensionsUsed`, sin recursos
externos, todas las mallas con `NORMAL`, `TEXCOORD_0` y `TANGENT`. Pivote en el centro de la base
(min y = 0). Jerarquía: cinco mallas (Caballo 32k, Banderas 34k, Bolívar 28k, Llama 14k, Pedestal 516).

## 2. Problemas del original tal cual

1. **Orientación:** el salto apunta a glTF −Z; el contrato `BOLIVAR_MODEL` (`src/domain/world/zones.ts`) pide +X. Visto en escena aparece de punta (captura `B-*`).
2. **Materiales:** `applySurfaceMaterials` sustituye por nombre `Kind_RRGGBB`; `Mat_Bronce_Envejecido` cae al gris de reserva y pierde sus mapas (captura `B-*`).
3. **Presupuesto:** 108k triángulos y 8,3 MB superan el contrato de la guía §8.6 (≤ 25 000, ≤ 2 MB, sin imágenes).

## 3. Optimización (`tools/optimize_ag.py`, Blender 5.2 sin interfaz)

Rotación −90° sobre la vertical (salto → +X), decimación *collapse* por pieza, materiales renombrados
al contrato, etiqueta `extras.buildingId = "bolivar-pedestal"` (la misma que ponía el generador
anterior). El original no se toca.

Pérdida visual de 25k frente a 50k: a distancia peatonal no se distinguen (capturas `D-*` y `E-*`).
Se pierde la pátina por vértice y los mapas PBR propios; el bronce de biblioteca (rugosidad 0,4,
metal 1) se lee mejor en esta iluminación que el PBR propio (`F-*`, más oscuro y plano).

## 4. Capturas comparables (`capturas/`)

Misma iluminación y escala; cámaras en `tools/cameras-bolivar.json`: `p1-peatonal-perfil`,
`p2-peatonal-tres-cuartos` (una farola tapa parte del lado izquierdo) y `07-plaza-oblicua-benchmark`.
Prefijos: A publicado anterior · B Gemini tal cual · C Gemini con su PBR · D 25k contrato · E 50k · F PBR 25k.
Las capturas de la integración final están en `integracion/`.

Juicio frente a la referencia fotográfica `ref03`:

- **Caballo:** el de Gemini capta mejor el salto horizontal y la columna en diagonal.
- **Figura:** brazo extendido con la llama, mejor que el anterior.
- **Banderas:** se leen ruidosas y más estrechas que la onda acanalada real.
- **Antorcha:** la llama parece un manojo.
- **Bronce:** bien con el material de biblioteca.
- **Base:** 7,6 m, más corta que la base larga real y que los 9,6 m anteriores.
- **Cámara 07:** el monumento mide unos 60 px, así que ahí solo cuenta la silueta.

## 5. Compatibilidad

| Aspecto | Resultado | Evidencia |
|---|---|---|
| ID | Sin cambio: `bolivar-pedestal` | `plazaBolivar.ts` |
| Posición y rotación | Las sigue `landmarkPlacement`; el modelo acompaña al edificio | E2E `plaza-monument.spec.ts` |
| Selección, mover, girar, deshacer, no demoler | Sin cambio de código | E2E |
| Persistencia | Sin cambio de esquema ni de `ensureBolivarMonument` | E2E de recarga |
| Vista/Editar | Sin cambio | E2E |
| Una sola representación | La guarda B1 nueva: `bundledBolivarShown` en `src/scene/RoadsLayer.tsx` | `tests/unit/scene/bolivarRepresentation.test.ts` |
| Respaldo procedural | Se conserva mientras carga el GLB o si falla | `BundledBolivar` |

**Tamaño (resuelto con autorización del usuario).** `BOLIVAR_MONUMENT_SPEC` pasa de 9,6 × 4,8 × 8,6 m a
7,6 × 4,6 × 7,3 m, el tamaño propio del modelo. Al cargar, los guardados que conservan exactamente las
medidas viejas reciben las nuevas, con la misma posición y el mismo giro; sin esto, el modelo se
estiraría ×1,26 / ×1,18 / ×1,04. Un tamaño que haya fijado el usuario se respeta.

## 6. Pruebas

- Unitarias/integración: 396/396; la guarda B1, primero en rojo y luego en verde.
- E2E `plaza-monument.spec.ts`: 2/2 con un worker, contra un servidor de este checkout (`tools/playwright.existing-server.config.ts`). Con la configuración base fallaba porque reutilizaba un 5173 de otro worktree.
- Escena real: 1 grupo GLB, 0 mallas procedurales, 24 516 triángulos, base a la altura del suelo (y = 4,95 m).
- Rendimiento: una sola carrera de 5 s (`integracion/integrado-metrics.json`); el A/B con la GPU libre sigue **pendiente**.

## 7. Reproducir

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" --background --factory-startup --python docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar/tools/optimize_ag.py -- modelos/bolivar-desnudo-ag/bolivar_desnudo.glb docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar/glb
```

```powershell
node docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar/tools/inspect-glb.mjs public/models/plaza-bolivar/bolivar-desnudo.glb
```

```powershell
node docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar/tools/bolivar-ab.mjs --root . --cameras docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar/tools/cameras-bolivar.json --label prueba --samples 1 --run 5 --out docs/evidence/G1/PLAZA-SALTO/seleccion-bolivar/capturas
```

`bolivar-ab.mjs --glb <archivo>` sirve otro GLB en lugar del publicado sin tocar `public/`.
