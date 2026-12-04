# Pereira 2050 — cierre de UNITY-PORT-1 y organización del trabajo por agentes

Objetivo: cerrar UNITY-PORT-1 con verificación completa y dejar guía, tarjetas, auditoría y plan para que Codex y Antigravity implementen, con Claude Code como arquitecto y revisor.
Rama: `claude/unity-visual-port`. Entrega: documentos en `docs/` y `handoffs/`, commits de documentación en esta rama. Sin cambios de código de producto.

## Specs

- S1 «Cerrar correctamente UNITY-PORT-1»: «Pruebas E2E Chromium», «Compilación de producción», «Verificación manual», «Documentación de resultados», «Preparación de integración segura en la rama principal». «No declares aprobado visualmente lo que todavía requiere mi revisión.»
- S2 Guía técnica y artística «muy detallada que explique exactamente cómo conseguiste la mejora visual»: iluminación, materiales PBR y texturas, fachadas, GLB, Blender, renderizado y postprocesado, vegetación y objetos urbanos, rendimiento, LOD, organización de componentes, pruebas y comparación de imágenes; «archivos reales, parámetros, scripts, convenciones y ejemplos del repositorio». «Esta guía será obligatoria para Codex y Antigravity.»
- S3 Tarjeta ZONAS-0 para Codex desde la definición del informe UNITY-PORT-1, con dependencias comprobadas, archivos autorizados, contratos de datos, pruebas, restricciones de compatibilidad, criterios de aceptación e instrucciones de rendimiento. «No implementes tú ZONAS-0 salvo que identifiques una razón técnica importante que lo impida.»
- S4 Tarjetas independientes VIADUCTO-2, CIRCUNVALAR-1 y CIUDAD-VICTORIA-1, cada una con archivos permitidos, investigación necesaria, pruebas y agente recomendado. «No eliminar el trabajo previo del Viaducto.» «incluyendo el Éxito cuando corresponda geográficamente.»
- S5 Auditoría de herramientas (construcción, edición de edificios, carreteras, cámaras y navegación): qué funciona, qué requiere corrección, qué puede mejorarse, qué falta para una experiencia tipo videojuego. «No reescribas herramientas que ya funcionan.» Plan incremental.
- S6 Rendimiento: cuellos de botella, LOD, culling, geometrías fusionadas, instancias, memoria de GPU, shaders, efectos y tiempos de generación de zonas. «No reduzcas automáticamente la calidad gráfica para mejorar FPS.» «Presenta mediciones y alternativas.» p95 ≤ 33,3 ms a 1080p en el equipo escolar.
- S7 Arquitectura de «Pereira viva» (autos, peatones, rutas, intersecciones, animaciones, pausa y velocidad, integración con edición) y una tarjeta VIDA-1 para Codex. «No implementes todavía el sistema completo.»
- S8 Orden de ejecución y turnos: Codex (ZONAS-0, geometría vial, optimización, sistemas), Antigravity (zonas pequeñas, modelado, elementos urbanos), Claude Code (arquitectura, calidad visual, revisión, integración). «No autorices a varios agentes a escribir simultáneamente en el mismo checkout.» Trabajo paralelo solo con ramas y worktrees separados y contratos de integración.

## Tasks

| ID | Specs | Ruta | Estado | Evidencia |
|---|---|---|---|---|
| T1 | S1 | inline | en curso | build, unit, lint, E2E |
| T2 | S2 | inline | pendiente | |
| T3 | S3 | inline | pendiente | |
| T4 | S4 | inline | pendiente | |
| T5 | S5, S6 | inline + explorador de solo lectura (mapa de herramientas, regla de mapeo) | pendiente | |
| T6 | S7 | inline | pendiente | |
| T7 | S8 | inline | pendiente | |

## Log

- L1 (2026-11-16) Petición del usuario: cerrar UNITY-PORT-1, guía visual obligatoria, ZONAS-0 para Codex, tarjetas VIADUCTO-2 / CIRCUNVALAR-1 / CIUDAD-VICTORIA-1, auditoría de herramientas y rendimiento, arquitectura VIDA-1 y orden de agentes. Texto completo en la conversación del 16/11/2026; los fragmentos citados en Specs son literales.
- L2 `npm run build` (tsc && vite build) pasa en 5,8 s; paquete JS 1.351 kB (388 kB gzip). `vitest run` 315/315; lint limpio. Capturas pisadas por la E2E anterior restauradas con `git checkout -- docs/evidence`.
- L3 La caché OSM (`.cache/osm/roads.json`) tiene `oneway` en 1.068 de 1.807 vías y `lanes` en 582; el tipo `Road` no los conserva. Solo el viaducto los expone (`src/domain/geometry/viaduct.ts`). Afecta a VIDA-1.
- L4 Datos de las zonas pedidas: `bld_osm_w132158834` «Éxito» (comercial, altura por defecto), `bld_osm_r7428557` «Victoria» (institucional), `area_osm_r6038771` y `area_osm_w1569769851` «Plaza Ciudad Victoria», `bld_osm_w547107825` «Edificio Invico», 27 tramos «Avenida Circunvalar».
