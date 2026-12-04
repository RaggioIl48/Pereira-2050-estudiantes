# Sprint 1 · Sector oriental de Pereira

Rama `codex/gis-sprint-1`, base autorizada `a409869`. Generador y datos en `49f83e8`; carga, navegación y conservación de guardados en `ce75b43`. El commit que contiene este informe entrega las capturas y su reproducción. Queda pendiente la integración por el coordinador.

## Probar la entrega

Con `npm run dev`, abrir la ciudad en `/` y elegir **Herramientas → Lugares → Sector oriental · Calle 3E**. La captura aérea muestra calles sin edificación donde faltan huellas en OSM. La peatonal muestra las fachadas cerca del cruce de Calle 3E y Carrera 9. El sector conserva el modo de edición y la base IndexedDB existente. [Vista aérea](../docs/evidence/GIS-SPRINT-1/aerea.png) · [Vista peatonal](../docs/evidence/GIS-SPRINT-1/peatonal.png)

La caja piloto va de 4.809 a 4.814 N y de −75.678 a −75.674 E, aproximadamente 0,25 km². Aporta 194 huellas OSM editables, 37 tramos con nodos ordenados, 42 grupos de cruce antes de unirlos a los existentes y 15 manzanas inferidas. Once tramos alcanzan nodos del lado anterior. La franja del terreno suma 45 columnas × 435 filas. Las 357.135 muestras anteriores conservan su valor. Los 194 edificios carecen de altura y uso verificados. La semilla 2050 produce 50 de 6 m, 82 de 9 m y 62 de 12 m. El renderizador existente aporta color de fachada y acabado de cubierta. Los GLB emblemáticos continúan en su sistema actual.

## Evidencia reproducible

- Dos ejecuciones consecutivas del generador produjeron SHA-256 idénticos para geometría y elevación. La generación offline tomó 0,24–0,26 s en dos ejecuciones previas con menor carga; las dos ejecuciones finales con carga tardaron 2,10 s y 1,52 s, con 165–166 MiB de RSS máxima del proceso. Estos tiempos excluyen descarga y render.
- `npx --no-install vitest run tests/unit/gis` aprobó las tres pruebas GIS. Se contrastaron muestras del terreno, entidades anteriores, identificadores, geometría Three y guardados.
- `npm test -- --maxWorkers=3 --minWorkers=1` aprobó 401 pruebas en 53 archivos y `npm run build` completó TypeScript y Vite. ESLint pasó en los archivos de aplicación y pruebas modificados.
- En Chromium/SwiftShader se abrió la ciudad con 38.375 edificios (incluye el monumento editable) y 9.513 vías. Una altura de 19,25 m se guardó mediante el autosave real en un perfil de prueba aislado y sobrevivió a la recarga de la aplicación. Para repetir las capturas con un único navegador y un servidor de desarrollo local, ejecutar `node scripts/evidence/gis-sector.mjs http://127.0.0.1:5274/?quality=low`.
- La verificación independiente reprodujo tres guardados inválidos al mover 2 m cruces completos de la costura. Tras corregirlos, los tres conservaron los miembros desplazados, admitieron guardado y segunda recarga, y mantuvieron separadas las conexiones nuevas. La prueba de regresión cubre `jct_osm_892240369`.
- La revisión inmutable de Gentle AI quedó sin iniciar por `immutable_review_transport_unsupported`. La comprobación funcional y la verificación independiente sí se ejecutaron.

## Archivos entregados

| Ubicación | Contenido |
| --- | --- |
| scripts/osm/blocks.ts, fetch-sector.mjs, generate-sector.ts, terrarium.ts; scripts/build-pereira-data.ts | Extracción OSM acotada, ciclos viales, cálculo de terreno y decodificador reutilizado. |
| scripts/osm/fixtures/oriente/ | Configuración, extracto OSM, dos teselas Terrarium, licencias y guía para repetir o extender el piloto. |
| public/data/pereira-ampliada/sectors/oriente/ | sector.json y east.bin. |
| src/domain/world/sectorCatalog.json, sectorExpansion.ts, sectors.ts | Catálogo ordenado, unión de entidades y terreno, destino peatonal. |
| src/persistence/loadWorld.ts; src/ui/useWorldLoader.ts | Carga en la ciudad existente y aplicación del incremento a guardados compatibles. |
| tests/unit/gis/sector.test.ts, terrain.test.ts | Pruebas de datos, geometría, persistencia y terreno. |
| scripts/evidence/gis-sector.mjs; docs/evidence/GIS-SPRINT-1/ | Captura de la aplicación y dos PNG. |
| odd/tasks/gis-sprint-1.md; este informe | Registro y entrega de coordinación. |

## Límites para integración

El generador actual encadena extensiones orientales. Otros bordes requieren ampliar el ensamblado del raster. Las huellas incompletas, los multipolígonos sin vía exterior cerrada y los tramos sin dos vértices admitidos pueden quedar fuera. Los ciclos son una aproximación de manzanas. El origen, el esquema v2, el editor vial, el catálogo de modelos y el testigo compartido se conservaron. La licencia específica del MDT IGAC quedó pendiente; se usó el relieve Terrarium documentado. [Procedencia, resolución, fuentes y reproducción](../scripts/osm/fixtures/oriente/README.md)

Risk: item 1 (incorporación incremental a proyectos previamente guardados).
