# ZONAS-0 · Registro de zonas visuales

Base `5e320b3`, rama local `codex/zonas-0`. Se reutilizaron el kit de fachadas, la capa de objetos urbanos y los controles de edificios editables. El registro es de dominio y queda fuera de los proyectos guardados.

- La regla de selección toma el nivel máximo entre zonas y la separación de objetos se aplica entre zonas, con orden estable. La apertura de guardados que incluyen Catedral y carecen del área de la plaza conserva su modelo.
- El coordinador autorizó `src/scene/ModelBuildingsLayer.tsx` para pasar una colocación opcional a los hitos. El GLB importado por el usuario mantiene su ruta anterior.
- RED observado con `vitest run tests/unit/domain/zones.test.ts`: `Failed to resolve import "../../../src/domain/world/zones"`. Las pruebas focalizadas posteriores verificaron centros, detalle, igualdad de secuencia, áreas ausentes, determinismo, solapamientos y colocación.
- La carpeta [ZONAS-0](../docs/evidence/G1/ZONAS-0/README.md) contiene las vistas y el control A/A. La revisión del usuario y la aceptación de rendimiento se registran aparte.
- Pruebas de navegador: 28/31 por suite y repeticiones. La comparación de tiempo de cuadro quedó abierta por la dispersión de rondas. La generación de teselas varió de 555.3 a 559.4 ms. [Resultados](../docs/evidence/G1/ZONAS-0/README.md#pruebas-existentes).
