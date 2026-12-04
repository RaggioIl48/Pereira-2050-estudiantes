# AG-PLAZA-1 — Plaza de Bolívar reconocible y detallada

Encargo preparado para Antigravity el 12 de noviembre de 2026. Estado: listo para el siguiente turno coordinado; no despachado. Este documento completo es el prompt de trabajo. Codex revisará la integración y el usuario aprobará el resultado visual.

## Objetivo y resultado esperado

Mejora la Plaza de Bolívar de Pereira y los edificios que dan directamente a ella dentro del prototipo existente. El usuario pide «la plaza de bolivar debería estar muy detallada» y señala que «el bolivar está en una posición que no es, los edificios alrededor no se pueden reconocer».

Entrega una plaza reconocible caminando y desde arriba: monumento correctamente situado y orientado según referencias, Catedral con identidad arquitectónica, cuatro frentes urbanos identificables y espacio público coherente. Implementa y verifica los cambios. Una colección de ideas, un render independiente de Blender o cambios generales de color no completan este encargo.

## Entrada y coordinación

1. Lee `AGENTS.md`, `handoffs/STATE.md`, `docs/UNIFIED_PEREIRA.md` y este documento completo.
2. Usa exclusivamente `C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D`, rama actual `feat/g1-prototipo-pereira`. Registra HEAD y cambios previos sin sobrescribirlos.
3. El turno observado al preparar este documento es **Usuario**. La tarjeta no cambia el turno por sí sola. Comienza a escribir código cuando el coordinador te ceda el turno en STATE. No inicies otro escritor.
4. Conserva una sola ciudad en `/`, el guardado `pereira3d-expanded` y el archivo recuperable del centro antiguo. No crees otra aplicación, mapa, base de datos ni vista de demostración que sustituya la entrega integrada.
5. Trabaja por etapas dentro del mismo encargo. Si una herramienta opcional falta, continúa con las herramientas disponibles. No conviertas la instalación de MCP en el objetivo del trabajo.

## Evidencia técnica ya comprobada

| Punto | Evidencia y consecuencia |
|---|---|
| Posición del monumento | `src/domain/world/places.ts`: `plazaPlace` promedia los vértices y `bolivarPedestal` usa ese punto con `rotationDeg: 0`. Esto explica el criterio actual, pero no establece aún la coordenada real correcta. |
| Escultura | `src/scene/geometry/landmarkGeometry.ts`: `buildBolivarGeometry` es una interpretación procedural de bajo detalle. |
| Catedral | `buildCathedralGeometry` en el mismo archivo es esquemática. `src/scene/geometry/buildingGeometry.ts` aplica escala y orientación propias por `CATHEDRAL_ID`. |
| Edificios | `BuildingsLayer` agrupa geometría en sectores; `owners` vincula triángulos con edificios editables. Preserva selección, demolición, resaltado y arrastre. |
| Modelos GLB | `ModelBuildingsLayer` y `modelLoader.ts` ya cargan modelos embebidos. El cargador normaliza dimensiones; comprueba las dimensiones de Building para evitar deformar un modelo exportado. No admite recursos externos en el GLB. |
| Caminata | El pedestal se usa también desde `ViewControls.tsx`. Corregir solo la malla dejaría una colisión en otra posición. |

## Etapa 1 — Referencias y diagnóstico medible

Antes de modelar, captura la plaza actual desde arriba, cuatro vistas peatonales hacia sus frentes y una vista del monumento con la Catedral. Guarda posición/objetivo de cámara, viewport, DPR y estado gráfico para repetirlas.

Busca referencias primarias, fotografías geolocalizadas y cartografía abierta. Consulta fuentes municipales, fotografías de Wikimedia Commons y OpenStreetMap; registra URL, autor, fecha de captura si está disponible, fecha de consulta y licencia. No confundas fecha de publicación con fecha de la imagen. Usa una época visual coherente y explica discrepancias entre fotografías.

Identifica en una tabla cada edificio que enfrenta la plaza: ID del proyecto, ubicación/frente, nombre confirmado o descripción neutral, fuentes, número de pisos observado, silueta, cubierta, materiales y rasgos distintivos. No inventes nombres ni medidas. Marca cada dimensión como observada, derivada o estimada.

Para el Bolívar, documenta posición actual y propuesta, referencia espacial, método de conversión a X/Z del proyecto, orientación y distancias a dos elementos fijos verificables. Reutiliza la transformación geográfica del proyecto. No uses el centro de la plaza como sustituto de una posición comprobada. Si las fuentes no permiten resolver una discrepancia importante, presenta la comparación al coordinador antes de fijarla como cierta.

Una imagen sirve como referencia; su disponibilidad pública no autoriza automáticamente incorporarla como textura. Registra licencias de todo recurso distribuido. No extraigas mallas ni texturas de Google Earth, Street View o videojuegos.

## Etapa 2 — Implementación por orden de prioridad

### A. Bolívar Desnudo

Corrige posición y orientación con la evidencia anterior. Mejora silueta del caballo, postura del jinete, proporciones del conjunto, pedestal y materiales. Usa vistas frontal, lateral y posterior cuando existan. Mantén una única representación, sin monumentos superpuestos. Render y obstáculo peatonal deben compartir posición, orientación y dimensiones; verifica que no aparezca enterrado ni flotando.

### B. Catedral

Reproduce los rasgos identificables de la fachada y el volumen que muestran las referencias: proporciones, accesos, vanos, detalles dominantes, cubierta y material. Comprueba su orientación hacia la plaza y su apoyo en el suelo. Respeta su ID y transformaciones editables. Evita alterar su escala solo para que encaje en una captura.

### C. Cuatro frentes de edificios

Mejora todos los frentes directamente visibles desde la plaza según el inventario. Prioriza silueta, altura relativa, ritmo de ventanas, balcones, plantas bajas y cubiertas; añade después detalle superficial. Los edificios identificados deben diferenciarse por arquitectura además del color. Las partes sin evidencia se documentan como aproximaciones.

Usa piezas y materiales reutilizables. Reserva modelos específicos para arquitectura singular. Las fachadas nuevas deben seguir al edificio al moverlo, girarlo o cambiar sus dimensiones y desaparecer cuando se elimina; no dejes decoraciones ancladas en coordenadas antiguas.

### D. Plaza y recorrido

Reproduce pavimentos, bordillos, jardineras, árboles y mobiliario respaldados por referencias, preservando espacio para caminar. Corrige apoyos y pequeñas uniones visuales dentro de la plaza. No cambies el acondicionamiento global del terreno, los accesos del viaducto ni la red vial para resolver una diferencia local. Si necesitas esa intervención, entrega evidencia y una solicitud acotada a Codex.

## Herramientas y evaluación de MCP

Repositorios consultados al preparar la tarjeta el 12 de noviembre de 2026. Antigravity debe verificar qué herramientas están realmente conectadas en su propia sesión. No se instaló ningún MCP para preparar este documento. La búsqueda de Blender en el catálogo de plugins de Codex no devolvió resultados; eso no demuestra ausencia en otros catálogos o clientes.

| Herramienta | Uso en esta tarea | Decisión y alternativa |
|---|---|---|
| [MCP for Blender, comunitario](https://github.com/ahujasid/mcp-for-blender) | Controlar Blender para preparar y revisar modelos. No es un producto oficial de Blender Foundation. | Evaluar compatibilidad con el cliente de Antigravity y Blender instalado. Probar primero inspección de una escena de trabajo y creación/exportación de un objeto sencillo. Si no está conectado, usar Blender local y scripts Python reproducibles. |
| [Playwright MCP, Microsoft](https://github.com/microsoft/playwright-mcp) | Navegar por la aplicación y comprobar interacciones/capturas. | Útil si ya está conectado. El proyecto ya tiene Playwright y las pruebas reproducibles deben quedar en el repositorio, aunque la exploración se haga por MCP. Un snapshot de accesibilidad no demuestra la fidelidad del canvas 3D: inspeccionar las imágenes. |
| CodeGraph MCP disponible en Codex | Localizar símbolos y dependencias antes de editar. | Comprobar disponibilidad propia en Antigravity. Si falla, usar búsquedas locales acotadas. No es una herramienta de modelado. |
| [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator) | Validar GLB exportados y registrar errores/advertencias. | Herramienta de validación, no MCP. Preferir ejecución local y conservar informe; no subir recursos del proyecto a un servicio sin autorización. |
| [Spector.js](https://github.com/BabylonJS/Spector.js) | Inspeccionar trabajo WebGL, llamadas de dibujo y recursos durante el diagnóstico. | Herramienta de diagnóstico, no MCP. Si no está disponible, registrar métricas del renderer y tiempos de fotograma con herramientas existentes. |

Registra para cada herramienta evaluada: versión o revisión, disponible/no disponible, prueba realizada, resultado, utilidad concreta y alternativa usada. No marques un MCP como probado solo por leer su README. Revisa documentación oficial compatible con las versiones locales de Three.js, R3F y Blender antes de usar APIs nuevas.

La instalación de servidores, complementos o dependencias nuevas debe presentarse al coordinador con nombre, procedencia, permisos, coste si existe y propósito. No edites configuración global, no actives servicios pagos ni reutilices credenciales. Un MCP capaz de ejecutar Python en Blender debe operar únicamente en el archivo de trabajo de esta tarea, con conexión local y sin abrir escenas personales. No es necesario instalar varios MCP para completar el encargo.

## Flujo de assets y rendimiento

- Guarda fuentes editables en `art/plaza-bolivar/` y exportaciones, si se utilizan, en `public/models/plaza-bolivar/`. Son assets de esta aplicación, no otro proyecto de juego.
- Usa escala métrica, pivotes documentados, orientación comprobada, normales correctas y materiales que el cargador soporte. Texturas embebidas; evita extensiones de compresión que exijan decodificadores no configurados. Respeta el límite vigente del importador, verificándolo en `src/persistence/modelAsset.ts`.
- Entrega el procedimiento o script de exportación y un inventario de archivos, bytes, triángulos, materiales y licencias. Valida los GLB cuando se utilicen y comprueba su aspecto dentro del juego.
- Conserva agrupación de geometría e instancias. Evita una malla por ventana o mobiliario que genere cientos de llamadas de dibujo. Simplifica el detalle lejano si la medición lo requiere.
- Mide antes/después en el mismo equipo, navegador, viewport, DPR, cámara y configuración. Tras 10 segundos de calentamiento registra al menos 30 segundos, tres veces, con mediana/p95 de tiempo de fotograma, llamadas de dibujo y triángulos. Registra método y hardware; no presentes FPS inventados.
- Usa como presupuesto de revisión la regla previa del proyecto: si mediana o p95 empeora más de 10 %, optimiza o entrega el coste medido como pendiente de aceptación. No declares A4-1 resuelto por esta tarea.

## Superficies de edición permitidas

Los siguientes archivos compartidos solo admiten cambios relacionados con la plaza. Los directorios nuevos están reservados para assets, configuración específica y pruebas de este encargo. Antes de editar, confirma que cada archivo sigue cumpliendo el papel descrito. Si falta una superficie necesaria, pide al coordinador una ampliación concreta con evidencia; no amplíes el alcance por tu cuenta.

```text
src/domain/world/places.ts
src/domain/world/plazaBolivar.ts
src/scene/geometry/landmarkGeometry.ts
src/scene/geometry/buildingGeometry.ts
src/scene/geometry/plazaBolivar/*
src/scene/BuildingsLayer.tsx
src/scene/RoadsLayer.tsx
src/scene/ViewControls.tsx
src/scene/SceneContents.tsx
src/scene/Ground.tsx
src/scene/PlazaBolivarLayer.tsx
tests/unit/scene/buildingGeometry.test.ts
tests/unit/scene/plazaBolivar.test.ts
tests/unit/domain/plazaBolivar.test.ts
tests/e2e/plaza-bolivar.spec.ts
art/plaza-bolivar/**
public/models/plaza-bolivar/**
docs/evidence/G1/AG-PLAZA-1/**
handoffs/2026-11-12-AG-PLAZA-1-resumen.md
handoffs/STATE.md
```

No cambies formatos persistidos, importador GLB, dependencias, datos fuente de toda Pereira ni comportamiento global del editor. Reutiliza `buildBuildingArrays`, `owners`, las transformaciones del Building vivo, `bolivarPedestal`, `groundAt` y los comandos existentes de edición. Una tabla visual por ID puede describir el estilo de un edificio, pero su ubicación y dimensiones deben provenir de la entidad actual. No resucites edificios demolidos ni sustituyas modelos importados por el usuario.

Las mejoras deben verse también al abrir un guardado existente sin reiniciarlo. Si una corrección de posición persistida requiere migración o decisión sobre cambios del usuario, detén solo esa parte y presenta el caso a Codex; nunca sobrescribas sus datos silenciosamente.

## Pruebas y aceptación

Escribe primero una regresión que falle para reglas deterministas corregidas, en particular la colocación del monumento y coherencia entre visual/obstáculo. Para calidad artística, conserva referencias y evidencia visual; no inventes una prueba automática de parecido.

Ejecuta desde la raíz, usando los scripts existentes:

```powershell
npm run typecheck
npm run lint
npm test -- --maxWorkers=1 --minWorkers=1
npm run build
npx playwright test tests/e2e/plaza-bolivar.spec.ts tests/e2e/city-exploration.spec.ts tests/e2e/city-improvements.spec.ts tests/e2e/g1-road-editing.spec.ts tests/e2e/viaduct-visual.spec.ts
```

Usa contextos de navegador aislados y datos de prueba. No borres ni inspecciones el guardado personal del usuario. No actualices capturas de referencia automáticamente para ocultar regresiones. Registra comandos, resultados reales y comprobaciones no ejecutadas.

| Criterio | Evidencia requerida |
|---|---|
| Monumento situado y orientado | Tabla antes/después, fuentes, método y vistas superior/lateral; colisión en la misma posición. |
| Catedral identificable | Fotografía de referencia y captura comparable; proporciones, fachada, cubierta y apoyo revisados. |
| Cuatro frentes reconocibles | Inventario por ID y comparación de cada frente; pendientes explícitos si falta evidencia. |
| Plaza detallada y transitable | Recorrido documentado alrededor del monumento y hasta los frentes, sin saltos artificiales ni elementos flotantes. |
| Edición conservada | Seleccionar, mover, girar, cambiar dimensiones, demoler y deshacer un edificio detallado en datos de prueba. La decoración acompaña las operaciones. |
| Guardado conservado | Guardar y recargar un proyecto de prueba existente y uno nuevo; transformaciones/modelos se conservan y no hay duplicados. |
| Resto de la ciudad conservado | Pruebas viales/viaducto y capturas de control sin modificaciones ajenas al encargo. |
| Rendimiento evaluado | Tabla comparable antes/después, métricas y limitaciones del equipo. |

## Entrega a Codex

Entrega `handoffs/2026-11-12-AG-PLAZA-1-resumen.md` con resultado por criterio, archivos modificados, referencias/licencias, herramientas realmente usadas, capturas enlazadas, métricas, pruebas y limitaciones. Incluye un recorrido de revisión de cinco minutos desde `/` → Lugares → Plaza de Bolívar.

Conserva los cambios de otros agentes. Usa commits convencionales según el protocolo activo, sin publicar remotamente. Al terminar tu turno, registra resultados y pendientes en STATE y cede a `codex` para revisión. No declares aceptación visual del usuario en su nombre. La ciudad completa podrá adoptar este nivel de detalle después de revisar esta primera plaza.
