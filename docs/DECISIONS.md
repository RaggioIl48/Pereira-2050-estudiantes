# Registro de decisiones

## D-001 — Maqueta conceptual inicial
Estado: aprobado por el usuario.
Zona: Plaza de Bolívar de Pereira y unas pocas manzanas alrededor.
La primera versión será una maqueta editable, no una reproducción geográfica exacta.

## D-002 — Editor antes que simulador
Estado: aprobado como dirección del MVP.
Prioridad: crear, seleccionar, mover, rotar, redimensionar y eliminar edificios; crear y editar carreteras mediante nodos; guardar/cargar.
Simulaciones de tráfico, emergencia, terremoto y robótica quedan fuera de este primer ciclo.

## D-003 — Aplicación local primero
Estado: propuesta técnica.
Sin cuentas, backend remoto, nube ni telemetría en el MVP.

## D-004 — Stack inicial
Estado: aprobado por el usuario (2026-10-30), validado por Claude Opus.
React 18 + TypeScript + Vite + three + @react-three/fiber v8 + @react-three/drei v9 + zustand + zod; pruebas con vitest, @testing-library/react y @playwright/test. Versiones exactas fijadas.
No añadir motores adicionales hasta que un requisito lo justifique.
Detalle: `docs/OPUS_ARCHITECTURE_PLAN.md`, sección 2.

## D-005 — Entidad Area en el esquema v1
Estado: aprobado (2026-10-30).
Se añade `Area` (polígono de tipo `plaza` o `manzana`) al modelo mínimo para que guardar/cargar reconstruya también la plaza y las manzanas. Editable a partir de T7.

## D-006 — Intersecciones
Estado: aprobado (2026-10-30).
v1: cada nodo pertenece a una sola carretera; los cruces son superposición visual y nunca se fusionan identidades. v2 (con nueva aprobación): entidad `Junction` mediante migración 1 → 2.

## D-007 — Rotación en grados
Estado: aprobado (2026-10-30).
`rotationDeg` en los datos, normalizado a [0, 360); la conversión a radianes ocurre solo en la capa de escena.
Aclaración (2026-11-06, D-8 de la remediación): la conversión grados → radianes se hace solo en las funciones puras de `src/domain/geometry` que derivan valores de render. `src/scene` consume radianes sin volver a convertir. Datos, comandos, UI y JSON usan siempre grados. `rotationDeg` positivo = antihorario visto desde +Y; 0° = anchura alineada con el eje X.

## D-008 — Deshacer/rehacer
Estado: aprobado (2026-10-30).
Fuera del MVP. La arquitectura de comandos puros lo deja preparado.

## D-009 — Autoguardado local
Estado: aprobado (2026-10-30).
Autoguardado en `localStorage` en la tarea T7. Sin backend ni nube.

## D-010 — Ajuste a rejilla
Estado: aprobado como opcional (2026-10-30).
Ajuste de 0,5 m al arrastrar, desactivable con `Shift`; se incorpora en T2.

## D-011 — Ubicación de la app y rama
Estado: aprobado (2026-10-30).
La aplicación vive en la raíz del repositorio. Rama principal: `main`.

## D-012 — Orden de tareas
Estado: aprobado (2026-10-30).
La persistencia JSON (T6) se adelanta y se implementa justo después de T2. Orden: T1, T2, T6, T3, T4, T5, T7.

## D-013 — El simulador como objetivo del producto
Estado: aprobado por el usuario (2026-11-06).
El objetivo pasa a ser un simulador de ciudad conceptual, según `docs/roadmap/README.md`, fases F0 a F9. `specs/01-plaza-bolivar-editable-model.md` sigue vigente para F1 y F2; sus exclusiones de tráfico y simulación dejan de aplicar desde F4. Terremotos, emergencias y robots siguen fuera. Se mantiene D-002: primero el editor.

## D-014 — Dos implementadores por turnos
Estado: aprobado (2026-11-06). Requiere que el usuario enmiende `AGENTS.md`, reglas 2 y 3 (tarea F0-T2); hasta entonces, OpenCode no modifica código.
Antigravity implementa `src/ui`, `src/scene` y E2E. OpenCode implementa `src/domain`, `src/persistence`, `src/sim`, `src/state`, `src/seed` y sus pruebas. La tarjeta de cada tarea prevalece. Nunca trabajan a la vez. Quien no implementó una fase puede auditarla en solo lectura. Detalle: `docs/roadmap/PROTOCOLO-AGENTES.md`.

## D-015 — Orden y numeración de tareas
Estado: aprobado (2026-11-06).
Rige D-012, ahora expresado en las tarjetas F2-T1 a F2-T10. Queda sustituido el backlog T2…T6 de `handoffs/STATE.md` y del handoff, que contradecía a D-012.

## D-016 — Motor de simulación
Estado: aprobado (2026-11-06).
1 tick = 2 s simulados; 1 día = 43 200 ticks. Funciones puras en `src/sim`, semilla explícita y estado separado de `UrbanProject`. Prohibidos `Math.random`, `Date` y `performance` dentro de `src/sim`.

## D-017 — Modos Editar y Simular
Estado: aprobado (2026-11-06).
Al simular, el proyecto queda bloqueado. Volver a Editar conserva la simulación; si el proyecto cambia, se descarta tras confirmar.

## D-018 — Evolución del esquema
Estado: aprobado (2026-11-06).
Migraciones: v2 cruces (F3), v3 capacidades (F5), v4 líneas de bus (F6), v5 eventos (F8). Todo archivo de proyecto antiguo debe seguir abriendo. Hasta `v1.0.0`, las partidas guardadas de otra versión se rechazan con un mensaje claro.

## D-019 — Contenido neutro
Estado: aprobado (2026-11-06).
Moneda ficticia (`cr`), catálogos genéricos y nombres como «Residente 17». Los parámetros son valores de diseño, no datos reales. No se atribuyen costumbres, cifras ni eventos a Pereira; el contenido cultural real, si se desea, lo aporta el usuario como datos.

## D-020 — Edición de áreas
Estado: aprobado (2026-11-06).
La edición de `Area` se hace en F3-T5. Precisa a D-005 («editable a partir de T7») sin contradecirla.

## D-021 — Trabajo por lotes
Estado: aprobado (2026-11-06).
Cada implementador trabaja por **lotes** de 2 a 4 tarjetas consecutivas, fijados de antemano en `docs/roadmap/README.md`. Implementa todas seguidas (un commit por tarjeta, suite verde en cada una) y la revisión llega al final del lote, en una sola pasada. Los agentes siguen turnándose: no hay dos modificando el repositorio a la vez. Reglas en `docs/roadmap/PROTOCOLO-AGENTES.md`.

## D-022 — OpenCode integrado como implementador
Estado: aprobado y aplicado (2026-11-06).
Se enmendó `AGENTS.md` (roles y reglas 2, 3, 4 y 14): Antigravity y OpenCode modifican código por turnos; OpenCode sigue siendo auditor en solo lectura cuando audita; Claude Code sustituye a Opus y Sonnet. Cumple F0-T2.

## D-023 — Prototipo sobre datos reales de Pereira (G1)
Estado: pedido por el usuario (2026-11-06).
La siguiente gran fase es `docs/roadmap/G1-prototipo-pereira.md`: centro de Pereira y viaducto, edición, varias vistas, caminar y caja de herramientas. Sustituye a F2 y F3 como siguiente paso; sus tarjetas se reutilizan donde G1 lo indica. La simulación (F4 a F9) queda para después. Cambia D-001 («maqueta conceptual») y modifica D-013.

## D-024 — Claude Code también implementa
Estado: pedido por el usuario (2026-11-06). Modifica D-014.
Claude Code implementa el núcleo (datos, modelo, render, cámaras, recorrido). Antigravity implementa paneles, formularios y E2E sobre contratos fijados. OpenCode queda como auditor en las puertas de fase; deja de tener lotes de implementación en G1. Siguen por turnos y nunca a la vez. Se enmendó `AGENTS.md`.

## D-025 — Fuentes de datos y licencia
Estado: decidido por el arquitecto; pendiente de que el usuario lo conozca (2026-11-06).
OpenStreetMap (ODbL) y Mapzen Terrain Tiles, descargados solo al construir el dataset, guardados en el repositorio. La aplicación no se conecta a internet (regla 11). La atribución «© OpenStreetMap contributors» debe verse en la interfaz. Si el dataset o un derivado se publica, ODbL exige atribución y compartir la base de datos derivada bajo la misma licencia.
Sustituye a la exclusión de «importación automática de datos reales» de `specs/01` para esta fase, y a «no inventar coordenadas»: ahora vienen de una fuente citada.

## D-026 — Nombres reales; cambios en F1
Estado: decidido por el arquitecto (2026-11-06). Revoca D-3 de la remediación.
Los edificios y lugares pueden llevar su nombre real si viene de los datos. F1-T4 se cancela: la semilla se reemplaza por el dataset en G1-T3. De F1-T5 se ejecutan B-05, B-08 y B-04; B-01 y B-02 se absorben en G1-T3. F1-T6 pasa a G1-T12. D-019 sigue vigente para el contenido simulado futuro.

## D-027 — Caminar
Estado: decidido por el arquitecto (2026-11-06).
«Caminar» imita la interacción de Google Arts & Culture (clic para avanzar, arrastrar para mirar) dentro de un modelo 3D, sin fotos 360°. Se añade WASD. Fotos o fachadas reales quedarían para una fase posterior, con fuentes y licencia propias.

## D-028 — Claude Code continúa las tarjetas de Antigravity
Estado: pedido por el usuario (2026-11-06). Precisa D-024.
Antigravity se quedó sin tokens tras F1-T5 y G1-T8. Claude Code ejecuta el resto de G1. OpenCode sigue reservado para la auditoría final en solo lectura; un modelo económico basta para eso.

## D-029 — Referencias para la simulación: código abierto, no ingeniería inversa
Estado: decidido por el arquitecto (2026-11-07).
El usuario propuso estudiar un juego de construcción de ciudades, como Los Sims, con la herramienta REA. No se desensambla ni se descompila un juego comercial para reproducir sus mecánicas: sus licencias lo prohíben y el resultado sería código derivado. Las referencias para F4 a F9 (economía, transporte y cultura) serán fuentes que sí se pueden leer y citar: el código abierto de Micropolis (el SimCity original, GPL v3, publicado por Electronic Arts en 2008), OpenTTD (GPL) y la documentación pública de los juegos. Se estudian ideas y se escribe código propio. Además, REA no está conectado en esta sesión.

## D-030 — Delegar en Antigravity y controlar el consumo
Estado: decidido por el arquitecto; pendiente de que el usuario lo conozca (2026-11-07). Modifica D-028.
Antigravity vuelve a recibir lotes. Claude Code no puede manejarlo desde aquí: hay un CLI oficial (`agy`) y un puente no oficial por Chrome DevTools, y ninguno está verificado. Por eso el traspaso sigue siendo el testigo `handoffs/STATE.md`, con el usuario como intermediario. El consumo no se puede medir desde dentro de una sesión; se acota con lotes de 2 tarjetas como máximo, paradas obligatorias, lecturas por rango de líneas y resúmenes cortos.

## D-031 — Edición tipo videojuego y reparto del lote G1-A3
Estado: decidido por el arquitecto a partir de L8 (2026-11-07).
La edición de edificios y carreteras sigue los principios de `docs/roadmap/G1-edicion-tipo-juego.md`, tomados de Micropolis (solo ideas, no código). Un edificio **nuevo** no puede solaparse con otro; los datos existentes de OSM se respetan aunque se solapen. Antigravity puede tocar archivos de `src/scene` cuando su tarjeta los nombre; el núcleo de terreno, puentes, carreteras y cámaras sigue siendo de Claude Code.

## D-032 — Corrección del terreno al cargar
Estado: decidido por el arquitecto (2026-11-07).
`conditionTerrain` corrige el modelo de elevación al cargar: baja el suelo bajo los puentes, a partir de la altura a ambos lados, y talla los ríos para que siempre desciendan. Solo baja el suelo. El archivo `terrain.bin` no cambia; la corrección se recalcula en cada carga, en unos 0,5 s.

## D-033 — Carreteras tipo juego y deshacer
Estado: decidido por el arquitecto (2026-11-08).
- **Trazado:** clic a clic con vista previa y longitud. Cada punto se ajusta a un nodo a menos de 8 m, o si no a un tramo, que se parte.
- **Unión:** al tocar otra vía tras el primer punto, el trazado se une con un cruce y termina. Las identidades nunca se fusionan (D-006).
- **Puente:** se marca solo si el tramo cruza agua o una hondonada de más de 6 m bajo la recta entre sus extremos.
- **Deshacer:** cada gesto (un trazado, un arrastre, colocar y girar) es un paso. El historial guarda 100 pasos y se vacía al cargar o importar un proyecto.

## D-034 — Colisiones cinemáticas sobre superficies y sólidos derivados de los datos
Estado: implementado por el arquitecto en los pilotos Gobernación y Circunvalar (2026-11-26); pendiente de aprobación del usuario.
- **Sin motor de físicas.** Controlador cinemático propio con índice espacial en planta; Rapier y `three-mesh-bvh` se evaluaron y no se instalaron (`docs/COLISIONES-2050.md` §2).
- **Cuatro representaciones separadas y coherentes:** geometría visual, superficies transitables (los triángulos de pavimento que se dibujan), obstáculos sólidos (prismas desde los datos y caras de los GLB extraídas a datos) y grafo vial (validado contra las cotas de cada vía).
- **Regla de apoyo:** la superficie más alta al alcance del escalón del cuerpo. **Regla de contacto:** empuje por la normal y deslizamiento; nunca volver a una posición anterior.
- Lo oculto (capas, sectores, LOD) no quita sólidos. No cambia `schemaVersion: 3` ni lo que se guarda.

## Decisiones de la remediación de T1 (`reviews/REMEDIATION_PLAN_01.md` §1)
Estado: aprobadas (2026-11-06) con la recomendación del plan. Sus ids son propios de ese plan y no equivalen a D-001…D-008 de este registro.

| Id del plan | Decisión |
|---|---|
| D-1 | Campos numéricos: borrador local; se confirma con `Enter` o `blur`; nunca se despacha al teclear. Valor inválido: el modelo no cambia, se muestra el error y al salir se restaura el último válido. `Esc` descarta el borrador. |
| D-2 | El arrastre exige que el edificio ya esté seleccionado al pulsar y superar un umbral de 4 px. |
| D-3 | Etiquetas de la semilla: `Volumen religioso 1`, `Volumen institucional 1`, `Volumen comercial 1`. |
| D-4 | Se aprueba `@testing-library/user-event`; se retira `@testing-library/jest-dom` si no se usa. |
| D-5 | Se autoriza extraer `NumericField` en `src/ui/`, solo para este panel. |
| D-6 | Se aprueba `docs/evidence/T1/` para la evidencia manual. |
| D-7 | No se acepta coma decimal por ahora; se rechaza con mensaje claro y se documenta en `docs/LIMITATIONS.md`. |
| D-8 | Los datos persistidos siempre van en grados. `domain/geometry` puede devolver radianes porque es una derivación hacia el render. Sin cambios de código. Precisa a D-007. |
