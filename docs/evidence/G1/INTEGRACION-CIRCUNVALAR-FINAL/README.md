# Pereira 2050 · Integración final de Circunvalar

| Campo | Valor |
| --- | --- |
| Fecha | 2 de diciembre de 2026 |
| Rama | `codex/pereira-2050-circunvalar-final` |
| Base de comparación | `ae38544` |
| Último commit de código | `f3a4428` |
| Estado | Candidata local para revisión visual del usuario. |

## Entregas integradas

| Entrega | Commits de origen en orden de ascendencia |
| --- | --- |
| Parque Arboleda | `dd1d40b`, `7e50f15`, `92fba23`, `0a1d9d8` |
| Corredor La Rebeca–Comfamiliar y `FacadeSpec` | `abad47b`, `b6b54e2`, `1abe0ab`, `1c5dd5e`, `1090cd7`, `7406ee2` |
| Rasantes de Opus | `76142a2`, incorporado en `c0c3de7` |
| Protección de cámaras | `17c4901`, incorporado en `055c1c9` |

El fast-forward a `7406ee2` incorporó Parque Arboleda una vez. La rama de cámaras se importó con un bundle Git verificado con `0a1d9d8` como requisito. El objeto `17c4901` y sus metadatos de autoría se conservaron. Ambos merges combinaron los cambios sin conflictos de texto. En `055c1c9` se añadió la Sede Comfamiliar Enseñanza al registro de fachadas sólidas de cámara. En `f3a4428` se limitaron las nuevas juntas de anchura mixta al corredor. [SHA completos y padres de Git](mediciones/commits.txt).

El directorio de Git del repositorio principal era de solo lectura. El nuevo worktree `.worktrees/integracion-circunvalar-final` usa los metadatos locales en `.worktrees/integracion-circunvalar-final-repo`. El enlace de objetos al repositorio principal conserva la ascendencia de Git y evita duplicar su historial. `git branch` muestra la nueva rama desde el worktree de integración. Revisé las referencias locales y remotas disponibles en Git. La consolidación más reciente registrada era `ae38544`.

## Verificación vial

Las cotas son estimadas sobre datos abiertos OSM y un modelo de elevación SRTM/Terrarium. El recorrido se verificó sobre los triángulos que dibuja la aplicación y usa la conducción.

| Medición de la malla | Resultado integrado |
| --- | ---: |
| Cadena entre Calle 8 y Calle 1 | 838,1 m |
| Pendiente máxima en 10 m, eje | 12,27 % |
| Quiebre máximo de rasante, eje | 7,09 % |
| Escalón de rueda en el carril Rebeca → Arboleda | 0,000 m |
| Escalón de rueda en el carril Arboleda → Rebeca | 0,048 m |
| Acceso oriental, cota de llegada y pendiente máxima sobre 5 m | 26,650 m y 4,8 % |
| Holgura del pavimento sobre el terreno muestreado | 0,131–0,902 m |

El censo comparó las dos versiones de `roadSeams.ts` con los mismos anclajes de rasante integrada. Reprodujo 57 cuñas de anchura uniforme sin cambios, cinco mixtas de Circunvalar y una mixta de 1 m² fuera del corredor. La cuña externa en `jct_osm_899431115` se superponía en los 2.444 puntos de una rejilla de 2 cm. Su aporte de cobertura era cero y su cota quedaba bajo el perfil superior existente. La restricción de `f3a4428` conserva las cinco transiciones del tramo y elimina esa cuña externa. La regresión se prueba en `tests/unit/gis/circunvalarCorridor.test.ts`. La comparación del recorte del piloto occidental con entradas idénticas arrojó cero diferencias de triángulos. [Auditoría](mediciones/independent.json) · [Muestreo de la cuña](mediciones/outside-seam.json) · [Perfiles](mediciones/audit.json).

### Recorridos en el navegador

El guion recorrió puntos de referencia con las teclas de conducción y caminata de la aplicación. Chrome con Radeon 760M, resolución de escena 1280 × 680, 40 vehículos de tráfico activo y calidad predeterminada. Los recorridos se hicieron en `055c1c9`, antes de retirar la cuña externa en x ≈ 153. Las rutas del corredor están al este de x = 998 y el ajuste de `f3a4428` conserva sus cinco cuñas. Las lecturas de cota corresponden al cuerpo en el navegador. La prueba de carril de la tabla anterior usa el pavimento a un intervalo fijo de muestreo.

| Ruta | Verificación | Captura |
| --- | --- | --- |
| Rebeca → Arboleda, A | 162 de 162 puntos de avance, llegada a 3,83 m del final y tráfico visible. | [Cabina y tráfico](capturas/A-50.png) |
| Arboleda → Rebeca, B | 162 de 162, llegada a 3,95 m. El control de prueba estuvo casi detenido 5,17 s, luego avanzó. | [Avenida hacia La Rebeca](capturas/B-50.png) |
| Calle 5 y rampa oriental, C | Llegada a 2,88 m del final modelado, con pérdida puntual de apoyo al inicio de Calle 5. | [Llegada en persecución](capturas/C-85.png) |
| Calle 6, D | Cruce transversal recorrido, con salto máximo por cuadro de 0,057 m a lo largo de la trayectoria. | [Cruce desde cabina](capturas/D-50.png) |
| Calle 4 Bis y Av. Juan B. Gutiérrez, D2 | Recorrido completado, con incorporación sobre el tramo de rasante. | [Incorporación](capturas/D2-50.png) |
| Caminata por ambas aceras, E | Recorrido completado. Se registró un desnivel de 0,448 m en el cambio de soporte junto a Calle 5. | [Paso peatonal](capturas/E-50.png) |

[Datos de las seis rutas y la GPU](rutas/drives.json). Los CSV del mismo directorio contienen posición, tiempo, velocidad y elevación del cuerpo.

## Fachadas y cimentaciones

Los archivos GLB, los perfiles de `FacadeSpec` y los datos de detalle de fachada coinciden con `7406ee2`. Los edificios mantienen sus identificadores editables. La rasante recalcula las cimentaciones a partir de las huellas existentes.

| Edificio o zona | Lectura en el modelo integrado |
| --- | --- |
| Centro comercial Parque Arboleda | Piso de la cimentación 26,50 → 26,65 m. La base del GLB conserva la cota del montaje en la ladera. Se ven el podio, la torre, el acceso principal y los peldaños. |
| Torre de Málaga, esquina Calle 5 y frente sur | Los dos primeros GLB conservan la altura de colocación. El frente sur baja 0,043 m. Se validaron los cuatro GLB de edificios y el entorno anclado de Arboleda. |
| Clínica, Urgencias, Mall Plaza y Sede Enseñanza | Los cuatro GLB conservan la cota de colocación dentro de 1 mm a través del cambio vial. La Sede conserva su base de 42,813 m. |
| Torre `w806206873` | Piso 45,821 → 45,192 m. Cimentación escalonada y extremo inferior de los apoyos al menos 0,678 m por debajo del terreno muestreado. |
| Edificio `w806203944` | Piso 22,338 → 24,928 m. Cimentación escalonada, extremo inferior de los apoyos al menos 0,602 m por debajo del terreno. La cara descendente tiene un zócalo de hasta 6,0 m. |

De 742 huellas se movió el piso más de 1 cm o cambió el tipo de cimentación de 86. La cota de cimentación y el origen del GLB son medidas diferentes en los edificios modelados en ladera. La comprobación visual se centró en los accesos y fachadas principales documentados. [Censo de cimentaciones](mediciones/foundations.json) · [Colocación y apoyos de los modelos](mediciones/independent.json) · [Sede Enseñanza](capturas/candidata-ensenanza.png).

## Cámaras y editor

Los E2E en Radeon 760M comprobaron el arrastre vertical frente a la fachada de Arboleda, el zoom frente a la Clínica Comfamiliar y el desplazamiento lateral con la cámara sobre el terreno. La escena conservó la altura del ojo y la inclinación de mirada en Peatonal. La prueba de conducción cambió por Persecución, Cabina y Aérea mientras recorría la ciudad. Las pruebas unitarias de `cameraCollision.ts` comprobaron márgenes del plano cercano, barrido por esquinas, paso aéreo a altura segura, brazo de persecución frente a muros y contacto con triángulos reales del GLB.

La comprobación frontal adicional empezó a 7 m de cada fachada y solicitó un zoom cuyo destino quedaba tras el muro. El ojo se detuvo a 0,375 m de los triángulos visibles en Arboleda y Sede Enseñanza. Un intento anterior movía la cámara de una fachada a la otra directamente y la primera pared interceptó el reposicionamiento. La repetición reinició la vista entre ambos casos y verificó su posición de partida. [Lecturas](mediciones/e2e-camera-confirmed.log) · [Arboleda](capturas/arboleda-contacto.png) · [Sede Enseñanza](capturas/ensenanza-contacto.png).

En el mismo flujo se seleccionó un edificio por la fachada y se cambió su acabado. Los E2E de edición comprobaron colocación, giro, demolición reversible, cambios de anchura y de coordenadas de nodos. El flujo de persistencia general exportó un archivo, recargó conservando cambios, restauró la referencia y reimportó el archivo.

## Comprobaciones automatizadas

| Comprobación en `f3a4428` | Resultado |
| --- | --- |
| TypeScript, ESLint y Vite en producción | Pasaron. Vite conserva los avisos sobre tamaño del bundle e importación estática y dinámica de `modelLoader.ts`. |
| Vitest completo | 746 de 746 en 110 archivos. Incluye la regresión de la cuña externa y serialización de propuestas v3. |
| Validadores GLB de Arboleda, La Rebeca y fachadas | Pasaron sin errores ni avisos. |
| Validador histórico `scripts/circunvalar/validate-circunvalar.mjs` | La geometría, los presupuestos y los recursos pasan. El comando devuelve 1 por su guarda de archivos contra `e4d928d`. Reproduje el mismo retorno en `ae38544`. |
| `visual-mobility` aislada | 2 de 2 en Chrome con Radeon 760M. Cuadros medidos en la vista de esta prueba con p95 de 16,9 ms. |
| Otros E2E del repositorio | 16 de 16. Arboleda, La Rebeca–Comfamiliar, cámaras, conducción, tráfico, colisiones, edición y persistencia. |
| Propuesta v3 en el editor estudiantil | Se descargó un JSON con `schemaVersion: 3`, grupo, título y edificios. Se abrió desde otra sesión de Chrome después de confirmar el reemplazo y reapareció el título. |
| Zoom frontal más allá del muro | Arboleda y Sede Enseñanza conservaron un margen de 0,375 m sin atravesar la fachada. |

En este entorno el intento normal de Playwright quedó bloqueado en la conexión local a Vite. Las pruebas de navegador se ejecutaron en Chrome con archivos locales servidos por interceptación de rutas. Una compilación de diagnóstico exportó los mismos módulos de estado y R3F en las rutas que usan los E2E. La compilación de producción convencional se verificó aparte y se usó en los recorridos y en el A/B.

El primer guion adicional de v3 agotó el tiempo buscando una etiqueta de «Otro sector» con distinta puntuación. La primera repetición comprobó el archivo descargado y llegó a la reapertura, cuyo diálogo quedó descartado automáticamente. La repetición final seleccionó el valor del campo y aceptó el diálogo en una sesión vacía.

[Registro de `visual-mobility`](mediciones/visual-mobility-solo.log) · [Matriz E2E y primer intento v3](mediciones/browser-matrix.log) · [Reapertura v3 aprobada](mediciones/e2e-final-verification.log) · [Validador histórico en la base](mediciones/validador-historico-base.log).

## Rendimiento de producción

Base `ae38544` → candidata `f3a4428`. Radeon 760M por ANGLE/D3D11, resolución de escena 1920 × 1020, escala 1,5, calidad predeterminada, tráfico apagado y tres ventanas de 4 s por encuadre tras 4 s de calentamiento. El guion verificó la posición real de la cámara antes de medir cada escena. Descarté una primera serie exploratoria en Comfamiliar en la que el barrido había recortado la posición solicitada.

| Vista | FPS | P95 ms | CPU ms | GPU ms | Llamadas de dibujo | Triángulos | Heap JS MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Parque Arboleda | 53,2 → 46,8 | 31,2 → 25,8 | 18,10 → 20,58 | 19,60 → 21,73 | 671 → 822 | 2.541.315 → 2.671.730 | 1.096 → 1.245 |
| Clínica Comfamiliar | 54,9 → 67,7 | 12,3 → 12,7 | 17,66 → 14,16 | 19,01 → 15,88 | 177 → 173 | 1.381.133 → 1.415.502 | 1.097 → 1.232 |
| Parque La Rebeca | 46,3 → 56,1 | 86,1 → 29,4 | 20,96 → 16,67 | 21,71 → 18,45 | 567 → 540 | 2.283.087 → 2.272.632 | 1.121 → 1.258 |
| Sede Enseñanza | 60,2 → 64,6 | 16,8 → 16,0 | 15,87 → 14,93 | 16,75 → 15,85 | 300 → 296 | 2.086.091 → 2.079.337 | 1.104 → 1.238 |

Arboleda perdió un 12 % de FPS promedio en este encuadre y añadió 151 llamadas de dibujo. El heap JS aumentó aproximadamente 134–149 MB en las cuatro vistas. Comfamiliar registró picos en ambas compilaciones, con p99 de 599,8 → 413,1 ms. Las ventanas son cortas y la dispersión limita la atribución de los picos. Los archivos de medición incluyen la posición de cámara, cada ventana, los contadores de geometrías y texturas y los errores de página. [Base](mediciones/base-metrics.json) · [Candidata](mediciones/candidata-metrics.json).

| Capturas del mismo encuadre | Base | Candidata |
| --- | --- | --- |
| Parque Arboleda | [Base](capturas/base-arboleda.png) | [Candidata](capturas/candidata-arboleda.png) |
| Clínica Comfamiliar | [Base](capturas/base-comfamiliar.png) | [Candidata](capturas/candidata-comfamiliar.png) |
| Parque La Rebeca | [Base](capturas/base-rebeca.png) | [Candidata](capturas/candidata-rebeca.png) |
| Sede Enseñanza | [Base](capturas/base-ensenanza.png) | [Candidata](capturas/candidata-ensenanza.png) |

## Defectos pendientes

| Hallazgo | Reproducción, evidencia e impacto |
| --- | --- |
| Muescas interiores de 7 ↔ 10,5 m | En la avenida junto a Av. Juan B. Gutiérrez, `jct_osm_881192038`, consulte el pavimento en x = 1393, z = 871. El muestreo sobre `roadMesh.ts` encuentra terreno a 41,999 m y cero triángulos de pavimento. En `jct_osm_881197967`, x = 1565, z = 685 sí tiene pavimento en el punto exacto y queda 0,277 m sobre el terreno. Las esquinas interiores siguen siendo sensibles a recortar la curva. [Muestreo](mediciones/independent.json). |
| Caída fuera del carril en la ruta A | En la aproximación desde La Rebeca, el cuerpo bajó 0,277 m en un desplazamiento de 0,055 m cerca de x = 1732,951, z = 681,549. [Trayectoria](rutas/A-track.csv). |
| Calle 5, acceso este de Arboleda | Desde Calle 5 hacia la rampa, la trayectoria del guion baja 0,503 m en 0,106 m cerca de x = 1258,232, z = 783,912. En ese punto, `probe.ts` confirma que el cuerpo toma el terreno a 28,890 m, fuera de la malla de pavimento. La rampa llega a un zócalo sólido del modelo, que carece de portón o sótano transitable. [Trayectoria](rutas/C-track.csv) · [Captura](capturas/C-85.png). |
| Bordes de calzada | Junto a la acera de Calle 5 el peatón sube unos 0,45 m. El desnivel está asociado al terreno acondicionado de celdas de 10 m, inspeccionable por el perfil y el recorrido E. [Trayectoria](rutas/E-track.csv). |

Añadir transiciones interiores con cotas por vértice o reconstruir taludes afecta los contratos compartidos por pavimento, terreno y colisiones. Se requiere aprobación del usuario para ese rediseño. El cruce de Calle 6 `jct_osm_881234221` pasó a resolverse mediante el recorte de la calzada. La referencia antigua a este cruce como parche de `junctionPavement` en `docs/evidence/ROAD-JUNCTIONS` describe un montaje histórico.

## Ejecución

```powershell
Set-Location -LiteralPath 'C:\Users\Usuario Admin\Documents\Claude projects\Pereira 3D\.worktrees\integracion-circunvalar-final'
git log -1 --oneline
npm run dev -- --host 127.0.0.1 --port 5318 --strictPort
```

Abrir [Pereira 2050](http://127.0.0.1:5318/). En una copia sin dependencias, ejecutar `npm ci` antes de iniciar.
