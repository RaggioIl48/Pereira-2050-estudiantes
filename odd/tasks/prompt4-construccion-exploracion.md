# PROMPT 4 — Construcción y exploración

Objetivo: cámaras, editor modular de edificios, tráfico autónomo y conducción, visibles en Pereira 2050.
Rama: `claude/prompt4` (desde `892f9cb`) · Entrega: un commit por etapa, sin merge ni push · Pruebas: Vitest focalizado, E2E Chromium para capturas.

## Specs

- S1 (4A) «cámaras cenital, orbital y peatonal.»
- S2 (4B) «editor modular de edificios y personalización.» Condiciones del usuario: «Reutiliza los mecanismos existentes de edificios, `modelId`, biblioteca GLB, comandos, historial y persistencia. No crees sistemas paralelos.» «Añade únicamente los campos necesarios para guardar materiales, fachadas, ventanas, cubiertas y otras características editables.» «Conserva los IDs, huellas, posiciones, rotaciones y modelos existentes.» «Mantén compatibilidad con los proyectos guardados anteriormente. Si necesitas cambiar la versión del esquema, implementa y prueba la migración correspondiente.» «Las modificaciones deben funcionar con guardar, recargar, deshacer y rehacer.» «No alteres los modelos emblemáticos existentes ni sus características sin intervención del usuario.» «Realiza pruebas específicas de persistencia y compatibilidad.»
- S3 (4C) «vehículos autónomos siguiendo rutas.» «reutiliza la biblioteca de vehículos de Antigravity cuando su entrega esté integrada. Si todavía no está lista, utiliza temporalmente un vehículo existente y documenta la dependencia.» «Si faltan el grafo vial, las rutas o el reloj de simulación, respeta los contratos y dependencias existentes antes de implementar circulación automática.»
- S4 (4D) «conducción libre y cámaras de vehículo.»
- Restricción: «No hagas merge a la rama principal ni push sin autorización.»

## Tasks

| ID | Specs | Ruta | Estado | Commit |
|---|---|---|---|---|
| T1 | S1 | inline | hecho | `c8fce70` (atajos corregidos en T4) |
| T2 | S2 | inline | hecho | `dbbd108` |
| T3 | S3 | inline | hecho, vehículos provisionales | `0c17fb9` |
| T4 | S4 | inline | hecho | ver Log |

## Log

- L1 (2026-11-22, usuario): «Autorizo ampliar de manera controlada el esquema de persistencia de Pereira 2050 para permitir guardar las personalizaciones de edificios del Prompt 4. … Ahora continúa con el Prompt 4 de construcción y exploración. Ejecuta el trabajo en cuatro etapas, realizando un commit por cada funcionalidad completada … Al terminar, entrega un resumen por etapa con commits, funcionalidades terminadas, pruebas y pendientes.»
- L2: estado de partida. Ya existen vistas `orbit`, `top` y `walk` (`ViewControls.tsx`), pero cada cambio reinicia el encuadre y solo se cambian desde Herramientas. No hay grafo vial dirigido, rutas ni reloj de simulación (`src/sim` no existe). La biblioteca de vehículos de Antigravity (`gemini/vehicle-library`) no está integrada; existe `createVehicleModel` (AG-GRAFICA-MOVILIDAD-1).
- L3: T1 (4A). Foco compartido `cameraFocus`: cada vista lo publica y la siguiente se abre ahí (orbital oblicua, cenital centrada, peatonal en la calle más cercana mirando al foco). Selector siempre visible.
- L4: T2 (4B). Esquema v3: `Building.appearance` opcional (`catalog` = modelo y variante del catálogo modular; `materials` = ranura → material `Kind_RRGGBB`; ranuras `facade`/`roof` del volumen o nombres de material del GLB). El GLB del catálogo se incrusta una vez en `project.models` y se referencia con `modelId` (`catalog_<asset>`). Migración v1/v2 → v3 sin cambios de datos (prueba de IDs, huellas, poses y modelos). Comandos `setBuildingAppearance`, `assignCatalogModel`, `clearBuildingModel` (un paso de deshacer cada uno). Emblemáticos (Catedral, monumento, frentes de plaza, hitos de zona) y modelos importados quedan fuera del editor. Las saves v3 no se abren con versiones anteriores de la aplicación.
- L5: T3 (4C). Contratos respetados: F3-T6 (`src/domain/graph/roadGraph.ts`; `isPortal` recibe los límites explícitamente) y F4-T1 (`src/sim`: constantes, reloj, mulberry32, paso, hash y regla de capas de ESLint, comprobada una vez con un archivo de sonda). Tráfico determinista en `src/sim/traffic.ts`. Vehículos: `createVehicleModel` provisional; dependencia: integrar `gemini/vehicle-library`. Sin seguimiento de vehículos, semáforos ni sentidos (los datos abiertos usados no traen `oneway` salvo el viaducto). F4-T2/T3 (compilar mundo, simStore Editar/Simular) no se implementaron.
- L6: T4 (4D). Modo `drive`: modelo de bicicleta, choque con fachadas, altura de la superficie del peatón, cámaras persecución/cabina/aérea (C). Corrección de 4A: en Editar, 1-4 eligen herramientas; los atajos de cámara pasan a Mayús+1..4.
- L7 (2026-11-22, usuario): «Sí, autorizo integrar ahora la biblioteca de vehículos de Antigravity con los sistemas 4C (tráfico autónomo) y 4D (conducción).»
- L8: rama derivada `claude/prompt4-vehicles` (los cuatro commits intactos). `gemini/vehicle-library` (`786316e`…`b765064`) no estaba en ninguna otra rama; fusionada en `449262d`. `src/scene/vehicles/vehicleLibrary.ts`: carga cada GLB una vez con `loadBundledBuildingModel` (escala real, pivote en el suelo, frente +Z), clones que comparten geometría y materiales, ruedas y dirección animadas (solo el nodo exterior de cada rueda), respaldo procedural si un GLB falla. Tráfico: buseta para los buses; taxi, compacto o moto para los coches, por hash del id. Conducción: compacto, cámara de cabina en el asiento del conductor (+X local). Carril limitado a un cuarto del ancho del tramo. Los 96 avisos de textura sin imagen por carga ya existían sin vehículos.
