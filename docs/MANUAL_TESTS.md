# Pruebas manuales — Pereira 3D

## Tarea T1 — Esqueleto + Escena 3D + Edición de Edificio Paramétrico

**Fecha de ejecución:** 2026-10-30  
**Entorno de prueba:** Node v24.19.0, Chromium 130 (Playwright & Local Vite dev server en `http://localhost:5173`)  
**Responsable:** Google Antigravity (implementador)

### Matriz de Verificación Manual (Criterios 3–10)

| Paso | Criterio | Acción realizada | Resultado esperado | Resultado observado | Estado | Fecha |
|---|---|---|---|---|---|---|
| **P1** | Criterio 3 | Cargar la app y usar botón izquierdo, derecho y rueda del ratón en la vista 3D. | Se renderizan 3 edificios estilizados en colores diferenciados sobre un suelo cuadriculado de 400×400 m. Es posible orbitar, hacer zoom y desplazar la cámara fluidamente. | Los 3 edificios (Catedral, Palacio Municipal, Edificio Comercial) se visualizan con sombras sobre la rejilla. La cámara responde a rotación orbital, paneo y zoom. Sin errores en consola. | **Aprobado** | 2026-10-30 |
| **P2** | Criterio 4 | Hacer clic sobre la malla de un edificio en la vista 3D. Luego hacer clic en zona vacía del suelo y después presionar `Esc`. | El edificio se resalta con contorno visible (Edges azules) y brillo suave. El panel derecho muestra sus 9 propiedades (ID, tipo, etiqueta, posición X, Z, rotación, anchura, profundidad, altura). El clic en suelo o pulsar `Esc` deselecciona y vacía el panel. | Al hacer clic en la Catedral se activan los bordes celestes `#0284c7` y se despliega el formulario con sus 9 datos. Clic en el suelo o presionar `Esc` limpia la selección y vuelve al estado vacío. | **Aprobado** | 2026-10-30 |
| **P3** | Criterio 5 | Clic en un elemento de la lista lateral izquierda (Outliner). | El edificio correspondiente se selecciona, se resalta en el 3D y se muestran sus propiedades. | Clic en "Palacio Municipal" en el Outliner lo resalta con fondo azul en la lista, activa los bordes en el visor 3D y carga sus propiedades en el panel lateral. | **Aprobado** | 2026-10-30 |
| **P4** | Criterio 6 | Seleccionar un edificio y arrastrarlo con el botón principal del ratón por la escena. | El edificio se traslada suavemente en el plano XZ. La cámara no gira (OrbitControls bloqueado durante arrastre). La base del edificio se mantiene siempre en y = 0. | El arrastre desplaza el edificio únicamente en el plano horizontal (suelo); OrbitControls no interfiere. Al soltar, la posición final se consolida y la órbita de cámara se reactiva. | **Aprobado** | 2026-10-30 |
| **P5** | Criterio 7 | Modificar anchura (ej. 26 → 40), profundidad (ej. 42 → 30) y altura (ej. 30 → 50) en el panel. | La malla en 3D se redimensiona instantáneamente. La base del volumen permanece en y = 0 (el centro vertical sube a h/2). | La geometría se actualiza en tiempo real al modificar los valores válidos. La caja crece proporcionalmente hacia arriba sin hundirse en el suelo. | **Aprobado** | 2026-10-30 |
| **P6** | Criterio 8 | Escribir rotación en grados en el panel (ej. 45), presionar botones `+15°` / `-15°`, o presionar teclas `R` / `Shift+R`. | La orientación del edificio gira sobre el eje Y. Los valores fuera de [0, 360) se normalizan automáticamente (ej. 370° → 10°, -15° → 345°). | Los botones `+15°` y `-15°` actualizan el campo y la malla de inmediato. Las teclas de acceso rápido `R` y `Shift+R` funcionan globalmente (excepto cuando se escribe en campos de texto). La normalización a [0, 360) es exacta. | **Aprobado** | 2026-10-30 |
| **P7** | Criterio 9 | Introducir valores inválidos en campos numéricos (`0`, `-5`, `abc`, `500`). | No se modifica el modelo de datos en el store. El campo muestra borde rojo y mensaje de error indicando el rango permitido. Al desenfocar (`blur`), se restaura el último valor válido. | Al teclear `-5` o `0` en anchura aparece el aviso "Rango permitido: 1 a 200 m". El modelo en el DataInspector no cambia. Al salir del campo se restaura el valor previo y desaparece el error. | **Aprobado** | 2026-10-30 |
| **P8** | Criterio 10 | Realizar diversas modificaciones y observar el visor inferior `DataInspector`. | El JSON en vivo refleja exactamente las propiedades actualizadas. El `id` permanece completamente idéntico al original en todo momento. | El bloque JSON del DataInspector actualiza en vivo `position`, `rotationDeg`, `width`, `depth` y `height`. El `id` no cambia nunca. | **Aprobado** | 2026-10-30 |

## Lote AG-VIAL-1 — Edición precisa de nodos de carretera (AG-V1)

**Fecha de ejecución:** 2026-11-10  
**Entorno de prueba:** Node v24.19.0, Chromium (Playwright & Vite dev server)  
**Responsable:** Google Antigravity (implementador)

### Matriz de Verificación Manual

| Paso | Criterio | Acción realizada | Resultado esperado | Resultado observado | Estado | Fecha |
|---|---|---|---|---|---|---|
| **V1** | Selección de nodo | Trazar o seleccionar una vía con la herramienta Seleccionar (`1`) y hacer clic en uno de sus nodos. | El panel lateral muestra la sección "Nodo seleccionado" con su ID estable (`road-node-id`), su orden en la vía (`road-node-order`) y las entradas numéricas `Posición X (m)` y `Posición Z (m)`. | Se muestra la ficha con el ID del nodo, índice en la lista de nodos y sus coordenadas exactas en metros. Captura generada en `docs/evidence/G1/AG-VIAL-1/g1-editor-nodo-vial.png`. | **Aprobado** | 2026-11-10 |
| **V2** | Corrección de coordenadas | Modificar la posición X o Z ingresando un nuevo valor numérico y pulsar `Enter` o desenfocar (`blur`). | La coordenada se actualiza en el store, la vía ajusta su forma y longitud, y la otra coordenada se conserva sin alterar. | El nodo se traslada a la nueva coordenada, la longitud de la vía se recalcula en tiempo real en el panel. | **Aprobado** | 2026-11-10 |
| **V3** | Nodos en intersección compartida | Modificar coordenadas de un nodo conectado a otra vía mediante intersección. | Ambas vías mueven sus respectivos nodos conectados simultáneamente en un único paso de store. | Ambas vías actualizan sus nodos sincronizadamente a través del comando `moveRoadNode`. | **Aprobado** | 2026-11-10 |
| **V4** | Deshacer / Rehacer | Pulsar `Deshacer` (`btn-undo`) o `Ctrl+Z` tras modificar una coordenada. | La coordenada vuelve a su valor anterior en un solo paso de historial. | El nodo y la vía recuperan exactamente su posición anterior. | **Aprobado** | 2026-11-10 |
| **V5** | Validación de límites y error | Ingresar valor fuera de los límites del mundo o dejar el campo vacío. | Se muestra mensaje de error de límite, no se muta el proyecto en el store, y al salir del campo se restaura el valor previo. | Campo valida contra `getWorldBounds`, previene mutaciones erróneas y limpia el error en blur. | **Aprobado** | 2026-11-10 |
| **V6** | Datos OSM adicionales | Inspeccionar una vía con `tunnel: true` o `layer: number`. | Se muestran los campos de solo lectura "Túnel: Sí" y "Nivel OSM (layer)" sin interferir con la edición. | Renderizado condicional en solo lectura exacto. | **Aprobado** | 2026-11-10 |

## ZONAS-0 — Comparación visual

| Criterio | Evidencia | Estado |
|---|---|---|
| Conservación de la plaza con el registro nuevo | [Seis vistas, instantánea y control A/A](evidence/G1/ZONAS-0/README.md) | Pendiente de revisión del usuario |

## VIADUCTO-2 — Primer tramo

| Criterio | Evidencia | Estado |
|---|---|---|
| Comparar pilonos y tirantes y repetir el acceso a pie | [Capturas y verificación](evidence/G1/VIADUCTO-2/README.md) | Pendiente de revisión del usuario |

## CIUDAD-VICTORIA-1 — Edificios emblemáticos y espacio público

| Criterio | Evidencia | Estado |
|---|---|---|
| Comparar Plaza Ciudad Victoria, Estación Megabús Victoria, Lucy Tejada, Éxito (sin marca) e Iglesia San José | [Comparativas antes/después, referencias y métricas](evidence/G1/CIUDAD-VICTORIA-1/README.md) | Pendiente de revisión del usuario |

## CENTRO-A-PIE-1 · CAP-C1 y CAP-C2 — Rasantes compartidas y andenes

| Criterio | Evidencia | Estado |
|---|---|---|
| Caminar de Plaza de Bolívar a Ciudad Victoria por Carrera 8 y Calle 17: pisar andén y calzada sin flotar ni caer, ver sardinel, ciclorruta y andén hasta la fachada; mover un nodo de Carrera 8, deshacer y recargar | [Informe, auditoría, A/B y capturas](evidence/G1/CENTRO-A-PIE-1/C1/README.md) | Pendiente de revisión del usuario |

## PLAZA-SALTO · PS-B

| Comprobación | Evidencia | Estado |
|---|---|---|
| Reconocer los puestos abiertos al norte, las bancas y la silueta de tres cúpulas desde el recorrido peatonal | [Trípticos y resultados](../handoffs/2026-11-21-PS-B-resumen.md) | Pendiente de revisión del usuario |
