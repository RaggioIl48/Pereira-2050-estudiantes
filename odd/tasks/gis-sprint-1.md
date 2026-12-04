# Sprint 1 · Expansión GIS
Base a409869, rama codex/gis-sprint-1. Entregas funcionales en commits locales. Vitest y Chromium.
## Specs
S1. «Reutiliza el origen local existente.» «Comprueba resolución, formato, cobertura, sistema de coordenadas, acceso, condiciones de reutilización y permisos antes de utilizar las fuentes.»
S2. «Generación incremental por área.» «Conserva los cambios realizados por el usuario sobre la ciudad importada.»
S3. «Aprovecha las huellas de OSM.» «Incluye una vista aérea y otra peatonal.»
## Tasks
T1 S1–S3 generador y terreno verificados, inline, 49f83e8. T2 S2 guardados, navegación y terreno verificados, inline, ce75b43. T3 S3 capturas y recarga IndexedDB verificadas, inline.
## Log
L1. El coordinador pide un sector adyacente editable con terreno, vías, manzanas, edificios, confianza, semilla, pruebas y capturas. Confirma a409869.
L2. Se eligió el borde oriental por la densidad de huellas y vías en la consulta acotada de OSM. La malla base permanece anclada por su esquina noroccidental.
