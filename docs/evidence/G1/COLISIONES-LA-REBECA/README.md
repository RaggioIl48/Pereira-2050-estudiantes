# Pereira 2050 — integración de colisiones y La Rebeca

Candidata local con la arquitectura de colisiones de Opus, La Rebeca optimizada de Neon y el editor educativo. El flujo de propuestas v3 pasó en la base y en la integración. Queda abierta la aceptación del rendimiento a escala 1,5.

## Abrir el simulador

```powershell
Set-Location -LiteralPath 'C:\Users\Usuario Admin\.codex\worktrees\pereira-2050-colisiones-la-rebeca\Pereira 3D'
npm.cmd run preview -- --host 127.0.0.1 --port 5331 --strictPort
```

## Historial
Rama local `codex/pereira-2050-colisiones-la-rebeca`. La consolidación de partida es `d0f48e3`, el último commit de `codex/pereira-2050-sectores-integracion`. Las únicas ramas locales descendientes antes de la integración eran las dos entregas. El historial incluye sus commits originales.

| Entrega | Commits incorporados en orden |
| --- | --- |
| Opus | `d648722`, `d7e4462`, `1b134f2`, `f879989` |
| Neon | `14d58d9`, `f1f2901`, `e0fe53f`, `be45679`, `5486fac`, `4e0b1e9` |
| Integración | `ca73161` reúne ambas ramas. `e636363` conecta el manifiesto con el motor de colisiones. |

## Colisiones y escena

El índice registra los **266 tramos de muro y 22 polígonos** de los tres activos ambientales, así como **58 obstáculos simples** de mobiliario. Se conservan las plantas X/Z horneadas con escala y giro. Los 41 elementos de cota relativa usan la altura del terreno acondicionado y los 17 de cota fija mantienen su elevación. Una edición de un edificio actualiza su fuente en el índice. Clínica, Urgencias y Mall Plaza usan sus huellas editables como sólidos. La capa peatonal recibe las **15 superficies** del manifiesto. Los controladores de tráfico y conducción siguen tomando sus niveles de la red vial.

Se comprobó que la fuente detiene un vehículo y un peatón, que la rampa de Comfamiliar se recorre sobre el terreno real y que un cambio de terreno actualiza el mobiliario con la altura visual. La verificación independiente comparó 3.456 consultas de superficies fuera del aporte de La Rebeca contra la versión previa y recorrió los seis ejes de rampa y escalinata sobre terreno sintético. En la escalinata oriental, un contacto lateral deslizó al peatón unos 4 cm y pudo llegar a la terraza de 47,5 m.

La escena conserva la sectorización vial, las 17 fachadas detalladas de La Rebeca, los seis GLB con sus archivos Blender y el mobiliario instanciado. La validación de activos terminó con 0 errores y 0 avisos. [Box3 en Chromium](position-verification.json) comprobó **3/3 hitos, 3/3 activos ambientales y 58/58 posiciones**. Se inspeccionaron las vistas del [parque](capturas/integrated-rebeca.png), la [clínica](capturas/integrated-comfamiliar.png) y el [editor con datos recuperados](capturas/integrated-persistencia.png).

El parque conserva el mobiliario curado. La zona abierta alrededor de la clínica tiene menor actividad decorativa. Un lote posterior puede colocar peatones y mobiliario decorativos por sectores, con sus propios límites de visibilidad, y mantener separado el tráfico simulado.

## Persistencia v3

El mismo guion de producción pasó en `d0f48e3` y en la integración. Editó la altura de la Catedral a 35 m, exportó el archivo, recuperó el valor vía autoguardado después de recargar, restauró el valor inicial de 25 m y recuperó los 35 m al importar. [Base](capturas/base-persistencia.png) · [Integración](capturas/integrated-persistencia.png).

El intento con la prueba original contra producción se detuvo en su helper, que busca un módulo de desarrollo `/src/state/editorStore`. Los intentos iniciales en desarrollo expiraron antes de que apareciera la atribución de ciudad. En la comparación de producción, una copia local del guion activó el mismo modo de edición a través de `?perf=1`. Conservó las aserciones del flujo y el presupuesto de tiempo original. La integración no requirió cambiar el código de persistencia ni su esquema.

## Pruebas

| Comprobación | Resultado |
| --- | --- |
| TypeScript, ESLint y build de producción | Correctos. Vite conserva los avisos de tamaño de chunk e importación mixta. |
| Vitest | 721/721 en 106 archivos. Base exacta: 669/669. |
| Chromium con Radeon 760M | 13 escenarios integrados aprobados, incluida la repetición aislada de edición. |
| Gobernación | Conducción en tablero y túnel por separado, tráfico autónomo y 21 contactos contra la baranda. |
| Circunvalar | 504 m sobre la calzada. El choque frontal contra el edificio a 40 km/h registró 19 contactos y cero fotogramas de penetración. |
| La Rebeca y Comfamiliar | Modelos, lugares y ausencia de duplicación verificados. La sonda de Chromium usó el índice de la escena para recorrer el acceso de Comfamiliar de 43,82 a 44,29 m, sin contacto. |
| Editor | Arrastre X/Z, edición de altura, demolición y deshacer de un edificio de catálogo, plantación, guardado, restauración y comparación Antes/Después. |
| Herramientas viales | Edición de anchura, de coordenadas X/Z de un nodo, deshacer y visibilidad del pavimento al mover la cámara. |

La tanda de desarrollo obtuvo 9/10. La primera ejecución de la prueba de edición tipo juego se detuvo en Chromium con el error de captura de pantalla «Unable to capture screenshot» antes de comprobar la colocación. La base exacta pasó aislada. La integración también pasó aislada con la prueba original y las mismas aserciones.

La revisión de recibos se detuvo en la comprobación previa por falta de transporte inmutable en este entorno. La verificación independiente de superficies y colisiones sí se ejecutó.

## Capturas de Chromium

| Escenario | Evidencia |
| --- | --- |
| Parque La Rebeca | [Antes](capturas/base-rebeca.png) · [Después](capturas/integrated-rebeca.png) |
| Clínica Comfamiliar | [Antes](capturas/base-comfamiliar.png) · [Después](capturas/integrated-comfamiliar.png) · [Acceso peatonal](capturas/integrated-acceso-peatonal.png) · [Lectura del recorrido](peatonal-navegador.json) |
| Circunvalar | [Recorrido](capturas/integrated-circunvalar-circunvalar.png) · [Choque frontal](capturas/integrated-frontal-frontal-edificio.png) · [Lecturas](conduccion-navegador-integrated-circunvalar.json) |
| Gobernación | [Tableros](capturas/integrated-gobernacion.png) · [Tráfico](capturas/integrated-frontal-trafico-gobernacion.png) · [Lecturas](conduccion-navegador-integrated-frontal.json) |
| Edificio de catálogo | [Arrastre](capturas/03-edificio-catalogo-arrastrado.png) · [Demolición](capturas/06-edificio-catalogo-demolido.png) · [Deshacer](capturas/07-edificio-catalogo-recuperado.png) |
| Propuesta escolar | [Plantación](capturas/06-tres-arboles.png) · [Antes](capturas/07a-comparacion-antes.png) · [Después](capturas/07b-comparacion-despues.png) · [Recarga](capturas/08-propuesta-recuperada.png) |
| Carreteras | [Anchura](capturas/editor-anchura-carretera.png) · [Nodo](capturas/editor-nodo-vial.png) |

## Rendimiento

A escala 1,5, Circunvalar registró 24,3 FPS y p95 de 48,9 ms frente a 31,9 FPS y 40,5 ms de la base. Gobernación quedó en 22,5 FPS y 54,6 ms. A escala 1,25 y con la misma calidad, Circunvalar alcanzó 35,2 FPS, Gobernación 36,3 y el parque 57,1. El p95 siguió sobre 33,3 ms en las dos vistas viales. [Comparación de las cuatro compilaciones y mediciones sin resumir](rendimiento/README.md).

## Defectos viales pendientes

El lote mantiene las cotas de los tableros acordadas con Antigravity. Las siguientes correcciones requieren una prueba focalizada de la geometría visible, las trayectorias y la separación de niveles. [Diagnóstico de Opus](../../../COLISIONES-2050.md#6-pendiente).

| Hallazgo | Próximo cambio a validar |
| --- | --- |
| Calle 17, bifurcación `74583167`–`375276875` | Recortar el solape de calzadas en ambos carriles y confirmar la continuidad de la rampa. |
| Av. Belalcázar `74583523` | Resolver la acera dibujada unos 0,8 m por encima de la vía. |
| Acceso `907982447` | Revisar el pavimento dibujado unos 1,2 m por encima de la vía. |
| Placa norte de Calle 18, `402788007` | Ajustar la placa del cruce y reproducir el escalón de 0,547 m en ambos sentidos. |
| Tableros `74584355` y `926279613` | Solicitar aprobación para cualquier cambio de las cotas contratadas. |
| Trinchera de Belalcázar | Alinear una barrera visible con su colisionador antes de abrir la prueba de caída. |
| Puentes peatonales Ferrocarril y Belalcázar | Alinear primero el soporte con las escaleras y rampas dibujadas. |
| Urgencias y `road_osm_184332175` | Corregir en un lote vial el vértice OSM ya situado sobre el eje del acceso. |

## Próximo lote

Antes de diseñar el constructor escolar, perfilar CPU y memoria en las vistas más exigentes. El siguiente lote vial puede resolver el escalón de Calle 18 y el acceso de Urgencias con pruebas de continuidad.
