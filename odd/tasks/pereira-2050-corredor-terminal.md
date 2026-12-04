# Pereira 2050 — San Luis · Terminal · Calle 17 · Ciudad Victoria corridor

Branch `claude/pereira-2050-corredor-terminal` from `656c11d` (HEAD of `codex/pereira-2050-sectores-validacion`; its manifest still says `pending-user-visual-review`). Delivery: one commit per micro-delivery, no merge, no push. Tests: `npm run typecheck | lint | test | build | test:e2e`.

## Specs

- **S1 — Base.** "Utiliza el HEAD final de la siguiente consolidación aprobada visualmente. Verifica el commit y su contrato permanente. Crea rama y worktree independientes. No vuelvas a utilizar un repositorio antiguo por conveniencia. No modifiques el trabajo de Neon sobre Pinares–Álamos–UTP. No modifiques el motor vial de Codex."
- **S2 — Delimitation.** "Antes de construir, determina la relación geográfica exacta entre: San Luis. Gaviotas. Antigua La 14. Terminal de Transportes. Calle 17. Ciudad Victoria. Utiliza OSM, AMCO, fuentes oficiales y fotografías. No supongas que todas esas zonas pueden cubrirse con un único polígono o que son una sola manzana continua. Divide la misión en microentregas conectadas. Si una parte queda fuera del presupuesto, documenta el siguiente tramo en vez de declarar terminado todo el corredor."
- **S3 — Micro-delivery A.** "Reconstruye: Edificio principal de la Terminal. Cubiertas y plataformas visibles. Accesos vehiculares. Áreas de circulación. Aceras. Volúmenes comerciales. Fachadas cercanas. Relación con el sector de la antigua La 14." "Usa modelos Blender específicos para los hitos importantes y FacadeSpec para los demás. Entrega un commit."
- **S4 — Former La 14.** "Para la antigua La 14, verifica cuál es el estado temporal que corresponde representar. No reconstruyas como comercio actualmente abierto un edificio cuyo uso haya cambiado. Los elementos históricos deben identificarse como tales."
- **S5 — Micro-delivery B.** "Continúa desde la Terminal por segmentos verificables de Calle 17. No intentes construir todas las manzanas de una vez. Prioriza: Geometría y continuidad visual de calles. Fachadas comerciales. Edificios residenciales. Cruces y accesos. Topografía. Aceras. Volúmenes y alturas correctas. Elementos de transporte visibles. Completa primero dos o tres manzanas de alta importancia visual. Registra los siguientes tramos como trabajo pendiente, sin inventar su implementación. Entrega otro commit."
- **S6 — Ciudad Victoria.** "La zona de Ciudad Victoria ya contiene construcciones previas en el simulador. NO las elimines." "Reutiliza la biblioteca de estaciones Megabús cuya calidad visual ya ha sido bien recibida por el usuario. No crees una estación nueva incompatible con la biblioteca existente. Si no cabe en esta entrega, deja una microentrega C claramente pendiente."
- **S7 — San Luis and Gaviotas.** "Reconstruye los frentes más importantes que conecten la entrada urbana con la Terminal, siempre dentro de límites verificados. Da prioridad a la densidad correcta de edificios y a los hitos urbanos. No inventes edificaciones para llenar espacios. No reproduzcas toda la zona residencial sin referencias."
- **S8 — Compatibility.** "Los edificios deben seguir siendo editables cuando su tipo lo permita. Conserva la persistencia v3. No modifiques: Motor de renderizado. Motor vial. Física. Cámaras globales. Sistema general de streaming. Modelos de los demás sectores. Cambios de registro mínimos y documentados."
- **S9 — Performance.** "Utiliza: FacadeSpec. Modelos GLB optimizados. Instancing. Materiales compartidos. LOD. Sistema de sectores. Mide FPS, p95, draw calls y triángulos en producción. No conviertas todos los edificios secundarios en modelos Blender de alto detalle."
- **S10 — Visual evidence.** "Quiero vistas comparativas desde: 1. Entrada o fachada principal de la Terminal. 2. Acceso vehicular y plataformas. 3. Entorno del antiguo sector La 14. 4. Calle 17 desde el nivel de peatón. 5. Calle 17 desde el automóvil. 6. Ciudad Victoria y sus edificios principales, si fue modificada. Usa: Fotografía real | Consolidación anterior | Versión nueva. Verifica que las cámaras estén correctamente situadas dentro de la aplicación."
- **S11 — Tests.** "TypeScript. ESLint. Build. Vitest focalizado. E2E de visibilidad. Conducción. Colisiones. Edición y persistencia v3. No declares terminado un tramo que todavía no puede recorrerse o cuya geometría no se visualiza correctamente."
- **S12 — Delivery.** "Rama y worktree. Commits por microentrega. Edificios y sectores terminados. Segmentos de corredor efectivamente cubiertos. IDs GIS. Modelos y fuentes Blender. Capturas. Pruebas y rendimiento. Trabajo pendiente claramente delimitado. Handoff de integración. No hagas merge ni push. No modifiques otras ramas ni worktrees."

Assumptions (not user requirements): the request did not name the consolidation commit, so the latest consolidation HEAD was used; third-party photos without an open licence are modelling references only and are never committed.

## Tasks

- [ ] T1 — Geographic delimitation and references document (S2, S4) — inline — pending
- [ ] T2 — Micro-delivery A: Terminal and surroundings (S3, S4, S8, S9) — inline — pending
- [ ] T3 — Micro-delivery B: Calle 17 priority blocks (S5, S8, S9) — inline — pending
- [ ] T4 — Evidence, performance, tests (S9, S10, S11) — inline — pending
- [ ] T5 — Handoff, pending work C (Ciudad Victoria) and San Luis/Gaviotas (S6, S7, S12) — inline — pending

Route: inline throughout. Units share `zones.ts`, `sectors.ts` and one sector module and depend on each other, so no parallel writer reason applies.

## Log

### L1 — Original request (2026-12-03, verbatim)

PEREIRA 2050 — RECONSTRUCCIÓN DEL CORREDOR SAN LUIS–TERMINAL–CALLE 17–CIUDAD VICTORIA
Actúa como arquitecto urbano digital e ingeniero de integración 3D, especializado en Blender 5.2, GIS/OSM, Three.js r160, React Three Fiber y reconstrucción de sectores urbanos completos.
Modelo: Claude 5.5, razonamiento High.
MISIÓN
Continuar haciendo reconocible Pereira mediante un corredor urbano conectado que incluya:
* Sector San Luis.
* Entorno de Gaviotas, dentro de los límites geográficos verificados.
* Terminal de Transportes.
* Sector del antiguo almacén La 14.
* Calle 17.
* Conexión hacia Ciudad Victoria.
* Fachadas y edificios vecinos relevantes.
El objetivo es que el usuario pueda recorrer la zona y reconocer dónde se encuentra.
No quiero una gran cantidad de modelos aislados.
Quiero continuidad urbana.
BASE
Utiliza el HEAD final de la siguiente consolidación aprobada visualmente.
Verifica el commit y su contrato permanente.
Crea rama y worktree independientes.
No vuelvas a utilizar un repositorio antiguo por conveniencia.
No modifiques el trabajo de Neon sobre Pinares–Álamos–UTP.
No modifiques el motor vial de Codex.
1. DELIMITACIÓN REAL
Antes de construir, determina la relación geográfica exacta entre:
* San Luis.
* Gaviotas.
* Antigua La 14.
* Terminal de Transportes.
* Calle 17.
* Ciudad Victoria.
Utiliza OSM, AMCO, fuentes oficiales y fotografías.
No supongas que todas esas zonas pueden cubrirse con un único polígono o que son una sola manzana continua.
Divide la misión en microentregas conectadas.
Si una parte queda fuera del presupuesto, documenta el siguiente tramo en vez de declarar terminado todo el corredor.
2. MICROENTREGA A — TERMINAL Y ENTORNO INMEDIATO
Reconstruye:
* Edificio principal de la Terminal.
* Cubiertas y plataformas visibles.
* Accesos vehiculares.
* Áreas de circulación.
* Aceras.
* Volúmenes comerciales.
* Fachadas cercanas.
* Relación con el sector de la antigua La 14.
Para la antigua La 14, verifica cuál es el estado temporal que corresponde representar.
No reconstruyas como comercio actualmente abierto un edificio cuyo uso haya cambiado.
Los elementos históricos deben identificarse como tales.
Usa modelos Blender específicos para los hitos importantes y FacadeSpec para los demás.
Entrega un commit.
3. MICROENTREGA B — CALLE 17 Y ACCESO AL CENTRO
Continúa desde la Terminal por segmentos verificables de Calle 17.
No intentes construir todas las manzanas de una vez.
Prioriza:
* Geometría y continuidad visual de calles.
* Fachadas comerciales.
* Edificios residenciales.
* Cruces y accesos.
* Topografía.
* Aceras.
* Volúmenes y alturas correctas.
* Elementos de transporte visibles.
Completa primero dos o tres manzanas de alta importancia visual.
Registra los siguientes tramos como trabajo pendiente, sin inventar su implementación.
Entrega otro commit.
4. CIUDAD VICTORIA
La zona de Ciudad Victoria ya contiene construcciones previas en el simulador.
NO las elimines.
Compara lo existente con fotografías actuales.
Prioriza mejorar:
* Centro Cultural Lucy Tejada.
* Plaza Cívica Ciudad Victoria.
* Centro Comercial Victoria.
* Torre Central y otros edificios visibles.
* Estación de Megabús y accesos.
* Aceras, escaleras y desniveles.
* Frentes de edificios cercanos.
Reutiliza la biblioteca de estaciones Megabús cuya calidad visual ya ha sido bien recibida por el usuario.
No crees una estación nueva incompatible con la biblioteca existente.
Si no cabe en esta entrega, deja una microentrega C claramente pendiente.
5. SAN LUIS Y GAVIOTAS
Reconstruye los frentes más importantes que conecten la entrada urbana con la Terminal, siempre dentro de límites verificados.
Da prioridad a la densidad correcta de edificios y a los hitos urbanos.
No inventes edificaciones para llenar espacios.
No reproduzcas toda la zona residencial sin referencias.
6. COMPATIBILIDAD
Los edificios deben seguir siendo editables cuando su tipo lo permita.
Conserva la persistencia v3.
No modifiques:
* Motor de renderizado.
* Motor vial.
* Física.
* Cámaras globales.
* Sistema general de streaming.
* Modelos de los demás sectores.
Cambios de registro mínimos y documentados.
7. RENDIMIENTO
Utiliza:
* FacadeSpec.
* Modelos GLB optimizados.
* Instancing.
* Materiales compartidos.
* LOD.
* Sistema de sectores.
Mide FPS, p95, draw calls y triángulos en producción.
No conviertas todos los edificios secundarios en modelos Blender de alto detalle.
8. EVIDENCIA VISUAL
Quiero vistas comparativas desde:
1. Entrada o fachada principal de la Terminal.
2. Acceso vehicular y plataformas.
3. Entorno del antiguo sector La 14.
4. Calle 17 desde el nivel de peatón.
5. Calle 17 desde el automóvil.
6. Ciudad Victoria y sus edificios principales, si fue modificada.
Usa:
Fotografía real | Consolidación anterior | Versión nueva.
Verifica que las cámaras estén correctamente situadas dentro de la aplicación.
9. PRUEBAS
Ejecuta:
* TypeScript.
* ESLint.
* Build.
* Vitest focalizado.
* E2E de visibilidad.
* Conducción.
* Colisiones.
* Edición y persistencia v3.
No declares terminado un tramo que todavía no puede recorrerse o cuya geometría no se visualiza correctamente.
ENTREGA
Quiero:
1. Rama y worktree.
2. Commits por microentrega.
3. Edificios y sectores terminados.
4. Segmentos de corredor efectivamente cubiertos.
5. IDs GIS.
6. Modelos y fuentes Blender.
7. Capturas.
8. Pruebas y rendimiento.
9. Trabajo pendiente claramente delimitado.
10. Handoff de integración.
No hagas merge ni push.
No modifiques otras ramas ni worktrees.
CRITERIO DE ÉXITO
El usuario debe reconocer la Terminal de Transportes, su entorno y los tramos de Calle 17 reconstruidos.
Cuando el recorrido alcance Ciudad Victoria, deben conservarse los hitos ya existentes y mejorar las relaciones visuales con las calles y edificaciones circundantes.
La prioridad es una ciudad real, recorrible y coherente, no una colección de modelos aislados.

### L2 — Delimitation evidence (2026-12-03)

- OSM way 909873374, labelled "Terminal", is a Megabús station, not the bus terminal.
- Bus terminal: relations 6775847 / 6784973; main building `bld_osm_w458348885`, apron and loop road roughly x 90–220, z 1290–1520.
- Former La 14: relation 6775854; store building `bld_osm_w1569897599`. Leased by Agromercados La Montaña since 3 Feb 2022; current operation unverified, so it is shown as former La 14 with no open-store signage.
- AMCO barrio "Terminal" is a residential barrio about 700 m south of the bus terminal. San Luis Gonzaga and Las Gaviotas are separate barrios further south.
- Calle 17 northbound: Cra 18 z≈1030, Cra 17 z≈970, Cra 16 z≈830–880, Cra 15 z≈740, Av 30 de Agosto z≈600–650, Cra 12 z≈480, Ciudad Victoria z≈200–420.
