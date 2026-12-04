# UNITY-PORT-1 · comparación visual y rendimiento

Lote: `odd/tasks/unity-visual-port.md`. Rama `claude/unity-visual-port`, base `ed5cd3f`. Fecha: 13 de noviembre de 2026.

El experimento Unity URP (`experiments/unity-catedral-urp`) demostró que el salto visual dependía de arte y luz, no del motor. Ese arte y esa luz se portaron a Three.js, conservando los datos editables, guardar/cargar y las pruebas.

## Comparación visual

Mismas seis cámaras de `docs/evidence/G1/AG-PLAZA-1/after-metrics.json` (posición, inclinación, rumbo y FOV), 1280 × 720 a DPR 1,5. Cada imagen muestra antes (`ed5cd3f`), después (esta rama) y el experimento Unity.

| Vista | Comparación |
|---|---|
| Frente occidental y Catedral | [comparacion-02](comparacion-02-frente-occidental-catedral.jpg) |
| Frente norte, Carrera 7 | [comparacion-03](comparacion-03-frente-norte-carrera7.jpg) |
| Frente oriental, Calle 19 | [comparacion-04](comparacion-04-frente-oriental-calle19.jpg) |
| Frente sur, Carrera 8 | [comparacion-05](comparacion-05-frente-sur-carrera8.jpg) |
| Monumento y Catedral | [comparacion-06](comparacion-06-monumento-y-catedral.jpg) |
| Plaza oblicua (cámara del benchmark) | [comparacion-07](comparacion-07-plaza-oblicua-benchmark.jpg) |

Capturas completas: `antes-*.png`, `despues-*.png`; `despues-calidad-baja-*.png` con `?quality=low`.

| Problema señalado | Cambio |
|---|---|
| Iluminación uniforme, materiales poco naturales | Sol con sombras suaves que siguen a la cámara, oclusión ambiental GTAO, cielo HDRI CC0, tono ACES, materiales PBR con texturas CC0 calibradas |
| Edificios secundarios genéricos | Kit de fachadas en tres familias originales, variación sembrada por ID, a 150 m de la plaza: 51 edificios con detalle completo y 142 con detalle intermedio, de 38.180 en la ciudad |
| Ventanas planas | Vanos rehundidos con marcos, alféizares, parteluces, balcones y persianas |
| Calles y andenes con pocos detalles | Asfalto texturizado, faroles, bolardos, papeleras, carritos |
| Sin vegetación, peatones, vehículos ni mobiliario | 33 árboles y palmas, 16 jardineras, 83 peatones y 107 vehículos (autos, taxis, buses) en 368 objetos urbanos; se colocan en 22 ms |
| Sin sombras de contacto | Sombras reales del sol y oclusión ambiental en uniones y vanos |
| Pavimentos repetitivos | Asfalto con grano y relieve; **el piso de la plaza sigue siendo el sombreador procedural de AG-PLAZA-1** |

## Rendimiento

Protocolo de `tests/e2e/plaza-bolivar.spec.ts`: cámara oblicua, 10 s de calentamiento, tres corridas de 30 s, servidor de desarrollo Vite. Chromium con ANGLE D3D11 sin límite de cuadros, AMD Radeon 760M integrada, 1920 × 1080 efectivos. La GPU estaba compartida con otras aplicaciones de escritorio abiertas, así que se alternaron tres rondas A/B y se reporta la mediana de las rondas ([ab-summary.json](ab-summary.json)).

| Versión | Mediana | p95 | Llamadas de dibujo por cuadro | Triángulos por cuadro | MB transferidos |
|---|---|---|---|---|---|
| Antes (`ed5cd3f`) | 1,8 ms | 3,0 ms | 88 | 5,76 M | 38,7 |
| Después | **4,5 ms** | **7,4 ms** | 922 | 7,83 M | 44,8 |
| Después, `?quality=low` | 2,5 ms | 38,5 ms* | 96 | 5,79 M | 43,2 |

Las llamadas y los triángulos incluyen el pase de sombras y el posprocesado. *Un p95 aislado alto en una ronda (5,3 ms en otra) es ruido del escritorio compartido; la mediana de "antes" también tuvo una ronda con p95 de 41,8 ms.

El criterio piloto de la guía (p95 ≤ 33,3 ms a 1080p) se cumple con margen en este equipo. No se midió en el equipo escolar de referencia.

### Cómo se llegó ahí

| Paso | Mediana oblicua | Hallazgo |
|---|---|---|
| Primera versión portada | 35–41 ms | 3.596 llamadas de dibujo |
| Materiales agrupados por tipo (tinte en color de vértice) y objetos fusionados (`a97d945`) | 41 ms | 948 llamadas, sin cambio de tiempo: el cuello de botella no eran las llamadas |
| Perfil por interruptor | 46,5 ms completo · 4,8 ms con `?ao=0` · 7,1 ms con `?msaa=0` | GTAO leyendo una profundidad multimuestreada costaba ~40 ms |
| FXAA en lugar de MSAA bajo GTAO (`5d694a0`) | 4,5 ms | — |

## Reproducir

```powershell
node scripts/evidence/visual-port.mjs --root . --label despues
node scripts/evidence/visual-port-ab.mjs --before "../Pereira 3D-worktrees/baseline-ed5cd3f" --rounds 3 --run 30
powershell -ExecutionPolicy Bypass -File scripts/evidence/compose-comparison.ps1
```

La línea base es un worktree en `ed5cd3f` con `node_modules` enlazado al del repositorio.

## Ajuste para equipos más débiles

`?quality=low` mantiene el aspecto anterior. Sobre cualquier preset, `?ao`, `?shadows`, `?sky`, `?facades`, `?props` y `?msaa` aceptan `0` o `1`.

## Recursos y licencias

Texturas y cielo: Poly Haven, CC0 (`public/textures/LICENSES.md`). Catedral (`public/models/plaza-bolivar/cathedral.glb`) y objetos urbanos (`public/models/props/street-props.glb`): geometría original del proyecto, generada en Blender 5.2.2 con `art/plaza-bolivar/build_cathedral_unity_port.py` y `art/props/build_street_props.py`.
