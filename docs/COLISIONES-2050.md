# Colisiones, carreteras y superficies transitables (COLISIONES-2050)

Arquitectura común para que vías, puentes, edificios y obstáculos se comporten como se ven. Validada en dos pilotos: **Gobernación** (Complejos 1 y 2, Calle 17 en trinchera, OSM `375276875`, Calle 18) y **Circunvalar** (Fundadores–La Julia y extensiones a Calle 9 y Calle 8). **No es una corrección de toda la ciudad**: el núcleo funciona en todas partes, pero solo esos dos sectores se midieron y probaron.

Evidencia: [`docs/evidence/G1/COLISIONES-2050/`](evidence/G1/COLISIONES-2050/README.md). Registro de tareas: [`odd/tasks/pereira-2050-colisiones.md`](../odd/tasks/pereira-2050-colisiones.md). Decisión: D-034 en [`DECISIONS.md`](DECISIONS.md).

## 1. Diagnóstico (antes, `d0f48e3`)

Reproducible sin navegador: `npx vite-node scripts/collision/diagnose.ts --json salida.json` (carga la ciudad real con el mismo proceso que la escena).

| Cat. | Defecto encontrado | Causa real |
|---|---|---|
| C | Los costados del coche entran en los muros (2 esquinas dentro al circular paralelo a 0,6 m); una esquina penetra 0,38 m a 35°. | `stepCar` solo probaba **un punto**: el centro del parachoques, contra huellas de edificios. |
| C | En `74583321` y `560110755` el coche sale del tablero y cae 6–7 m. | No existía ningún obstáculo de parapeto, pila ni estructura: los GLB de Antigravity eran solo visuales. |
| D | Esas caídas eran saltos de 3 m por paso. | La altura se interpolaba `y += (suelo − y)·min(1, 10·dt)`, sin gravedad. |
| D | 901 resaltos en los pilotos; acera 0,83 m sobre `74583523`; captura de 4,3 m en `78603511`. | `surfaceHeight` daba prioridad fija acera → calle graduada → calle nivelada → terreno, sin mirar la altura del cuerpo, y entre franjas solapadas elegía la más cercana a la Y previa. |
| D | Tráfico: un vehículo bajo un puente podía tomar la cota del tablero (regla de 2,5 m / 8 m). | El tráfico conoce su vía pero pedía "la superficie más cercana a la Y anterior". |
| B | Huellas OSM de edificios sobre calzadas: 27 vías de los pilotos (p. ej. `bld_osm_w1569766547` sobre `402788002` y `78604045`). | Datos: el edificio está dibujado ahí, el coche se detiene ahí (también antes, con su punto). |
| B | Pavimentos dibujados superpuestos a distinta altura (5 zonas, §6). | Geometría vial: bifurcaciones y placas de cruce sin recorte. |
| B | La superficie analítica incluía taludes que la malla no dibuja junto a los cruces y franjas recortadas en las placas de intersección. | Dos modelos paralelos de la misma calzada (perfil analítico y malla). |
| E | 1 conflicto de nivel en toda la ciudad (`jct_osm_14168296690`, 1,65 m); 0 en los pilotos. | El grafo ya separa los cruces a desnivel en nodos interiores de puente. |
| A | 11 pares de calzadas no unidas superpuestas a < 0,4 m (posible *z-fighting*). | Datos OSM; no se tocaron. |

## 2. Decisión

Se compararon cuatro alternativas (versiones y licencias verificadas en npm el 2026-11-26):

| Alternativa | Veredicto |
|---|---|
| Rapier / `@react-three/rapier` | Descartada. La versión 2.x exige React 19 y R3F 9 (el proyecto usa React 18.3 y R3F 8.17); la 1.5 fija `rapier3d-compat` 0.14 (15 MB). Un motor de cuerpos rígidos no aporta nada a un coche cinemático, y seguiría haciendo falta derivar los colisionadores de los datos y reconstruirlos al editar. |
| `three-mesh-bvh` 0.10 (MIT, three ≥ 0.159) | No necesaria ahora: los sólidos son prismas simples derivados de datos y las superficies se consultan con una rejilla en planta. Es la vía de mejora si un activo necesita colisión triangular exacta (las escaleras de los puentes peatonales). |
| Consultas espaciales propias con Three.js | Incluida en la solución híbrida. |
| **Híbrida** | **Elegida.** Controlador cinemático existente + índice espacial propio + geometría de colisión separada del render, sin dependencias nuevas. |

## 3. Las cuatro representaciones

```
GEOMETRÍA VISUAL        RoadsLayer, BuildingsLayer, GLB de Gobernación     (lo que se ve)
SUPERFICIES TRANSITABLES collision/surfaces + meshSurface                   (dónde se apoya un cuerpo)
OBSTÁCULOS SÓLIDOS      collision/obstacles + cityObstacles + estructuras   (qué detiene un cuerpo)
GRAFO VIAL              graph/roadGraph + collision/graphLevels             (qué tramos se conectan)
```

Se mantienen coherentes por construcción, no por casualidad:

- **El pavimento transitable son los triángulos que se dibujan.** `RoadsLayer` publica los triángulos de pavimento, placas de cruce, pavimento piloto y taludes de la malla que acaba de construir (`collisionStore.drawnRoads`), y el coche y el peatón se apoyan en ellos (`meshSurface`). Si la capa de vías está oculta y las vías cambian, se usan los perfiles analíticos.
- **Los obstáculos salen de los mismos datos que el render**: huellas de edificio, tableros, pilas genéricas (la misma lista de puentes con estructura propia que usa `BridgeStructures`), parapetos donde la malla los dibuja (`hasDeckParapet`, la misma regla en `roadMesh` y en colisiones) y las caras empinadas de los GLB de Gobernación, extraídas una vez a datos con su SHA-256.
- **Nada funcional depende de lo dibujado en pantalla**: `CollisionSync` se monta siempre, fuera de capas, sectores y niveles de detalle. Ocultar un sector, bajar el detalle o apagar la capa de edificios no quita ningún sólido.

## 4. Contratos (`src/domain/collision`)

| Módulo | Contrato |
|---|---|
| `obstacles.ts` | `Obstacle {id, source, kind, shape, yMin, yMax}`: prisma vertical (polígono o muro con grosor). `ObstacleIndex.replaceSource(source, obstacles)` sustituye solo lo de esa fuente; `query(bounds, yLow, yHigh)` filtra en planta y en altura. |
| `cityObstacles.ts` | `syncCityObstacles(index, inputs, previous)`: compara edificios por identidad (las ediciones crean un objeto nuevo) y reconstruye solo los cambiados, demolidos o nuevos; los puentes solo si cambian vías, cruces, tableros o terreno. |
| `surfaces.ts` | `stackAt(x, z)`: **todas** las superficies sobre un punto (terreno, aceras, cada calzada solapada, un tablero por puente). `pickSupport(stack, y, reglas)`: la más alta al alcance del escalón; si todas quedan por encima, es un muro; si no hay ninguna al alcance por debajo, el cuerpo cae. |
| `body.ts` | `moveBody(world, cuerpo, estado, dx, dz, dt)`: subpasos de 0,25 m (coche) o 0,15 m (peatón), apoyo, presupuesto de bordillo, gravedad, empuje por la normal de contacto. `CAR_BODY` 1,9 × 4,4 m, esquinas de 0,25 m, escalón 0,22 m, pendiente máxima 50 %. `WALKER_BODY` círculo de 0,3 m, escalón 0,45 m. |
| `roadLevels.ts` | `heightOnRoad(roadId, x, z)`: la cota de la calzada de **esa** vía (tablero, rasante o perfil nivelado). La usan el tráfico, el validador del grafo y las pruebas. |
| `graphLevels.ts` | `findLevelConflicts(grafo, niveles)`: vértices que unen vías a más de 1,5 m de diferencia (conexiones falsas). |
| `meshSurface.ts` | Superficie de triángulos dibujados, con índice perezoso por sector de 500 m. |
| `structureColliders.ts` | Datos extraídos de los GLB (`scripts/collision/extract-structure-colliders.ts`), cargados aparte del paquete principal. |

### Reglas de movimiento

- **Sin teletransporte hacia atrás.** Ante un sólido, el cuerpo se empuja fuera según la normal de contacto lo justo para no penetrarlo; el coche pierde la parte de la velocidad que iba contra el sólido, gira hacia su tangente y sigue raspando; de frente, se detiene. Sin rebote.
- **Velocidad.** Ningún sólido se salta entre dos subpasos: el subpaso es menor que el núcleo del cuerpo más el grosor del muro más delgado. Probado a 22 m/s (tope del coche) en un solo paso de 0,25 s y, con el cuerpo, a 40 y 80 m/s.
- **Niveles.** Un tablero a 6 m nunca captura a un coche que pasa debajo, y una acera a 0,8 m sobre la calzada tampoco lo sube. De dos pavimentos dibujados uno sobre otro, el cuerpo va sobre el visible, el superior.
- **Cámaras.** Persecución, cabina y aérea siguen al coche; orbital, cenital y peatón libre no tienen colisiones (reglas distintas, por diseño). Caminar sí: muros, barandas y estructuras lo detienen y lo hacen deslizar; sube bordillos y escalones de hasta 0,45 m; desde un borde sin baranda cae con gravedad.
- **Tráfico.** Sigue el grafo y no choca. Cada tramo de su ruta lleva su vía, y el vehículo se apoya en la cota de esa vía.

## 5. Herramienta de depuración

`?debug=collision` (no aparece en ningún menú; sin el parámetro no se monta nada). Alrededor del coche, del peatón o del foco de la cámara dibuja: sólidos por tipo (edificio, parapeto, pila, techo de tablero, estructura GLB), superficies (tablero, calzada, andén, terreno), bordes de tablero (límites entre niveles), discontinuidades mayores que un bordillo entre superficies pavimentadas, superficies apiladas a distancia dudosa (magenta) y conexiones del grafo a distinta altura, y los contactos con su normal. La leyenda indica obstáculos, consultas, subpasos por fotograma, superficie de apoyo, coste de la última sincronización y sectores dibujados y ocultos.

## La Rebeca y Comfamiliar

Para Pereira ampliada, el índice incorpora los 266 tramos de muro y 22 polígonos sólidos de los tres activos ambientales de La Rebeca. Los hitos de Clínica, Urgencias y Mall Plaza conservan el colisionador derivado de su edificio editable.

Los 58 elementos de mobiliario usan formas simples y conservan su orientación y escala del manifiesto. Las piezas con cota relativa toman la altura del terreno acondicionado que usa su representación. Las 15 superficies de terrazas, escalinatas y rampas se suman al soporte peatonal. La superficie de conducción y el tráfico se siguen resolviendo con la red vial.

El contrato y la regeneración del manifiesto están en [Contrato de colisiones de La Rebeca](evidence/G1/LA-REBECA-COMFAMILIAR/CONTRATO-COLISIONES-OPUS.md).

## 6. Pendiente

**Zonas no corregidas en los pilotos** (geometría, categoría B; en magenta en la depuración; listadas en `scripts/collision/pilot-routes.ts`):

1. Bifurcación `74583167` / `375276875` en `jct_osm_14297879121`: la rampa graduada sale al 12 % y la Calle 17 sigue en trinchera; sus calzadas dibujadas se solapan unos 15 m, con hasta 1,6 m de diferencia. Es el mecanismo del resalto reportado cerca de z = 585. Por el eje, el salto por fotograma bajó de 0,66 m a 0,08 m en el navegador; en el carril oeste el coche sube a la rampa dibujada y baja con gravedad. Requiere recortar las calzadas en las bifurcaciones (geometría vial común a toda la ciudad).
2. Acera dibujada 0,8 m sobre la calzada de Av. Belalcázar (`74583523`, x≈43–57, z≈865–876).
3. Pavimento 1,2 m sobre `907982447` junto a su acceso (x≈170–205, z≈817).
4. Placa de cruce plana a −16,01 m sobre la Calle 18 (`402788007`), que desciende en su extremo norte (x≈64,6, z≈660–662): 0,36–0,57 m.
5. Tableros `74584355` y `926279613` que se encuentran con 0,42 m de diferencia (cotas contratadas por Antigravity: cambiarlas requiere aprobación).
6. El borde de la trinchera de Belalcázar junto a los extremos de los puentes gemelos no tiene barrera dibujada: el coche puede caer por él (física coherente con lo visible).
7. Los dos puentes peatonales de Gobernación no tienen colisión: su tablero de datos no sigue las escaleras dibujadas (−1,1 a +2,9 m).

**Resto de la ciudad (sin validar):**

- Parapetos: solo el viaducto principal los dibuja (y los tiene como sólidos) y los puentes de Gobernación los traen en su GLB. Los demás puentes no dibujan baranda, así que el coche puede salir por el borde y cae con gravedad. Para cerrarlo, dibujarles la banda de parapeto (`hasDeckParapet`): la colisión la sigue sola.
- Pilonas del viaducto: siguen sin ser sólidas.
- 27 vías de los pilotos tienen huellas de edificios OSM sobre la calzada; el coche se detiene en ellas porque el edificio está dibujado ahí.
- `RoadSurface.heightAt` (usado fuera de las colisiones) sigue incluyendo taludes junto a los cruces que la malla no dibuja; las colisiones usan `heightsAt` o la malla.

## 7. Cómo llevarlo a otra zona

1. Ejecutar el diagnóstico con la lista de vías de la zona (añadirla en `src/domain/collision/pilots.ts` y en `scripts/collision/pilot-routes.ts`).
2. `npx vite-node scripts/collision/pilot-report.ts` conduce cada vía en ambos sentidos y por carril: escalón máximo, metros fuera de nivel y bloqueos con su causa.
3. Abrir la zona con `?debug=collision` para ver los solapamientos (magenta) y los contactos.
4. Si la zona trae estructuras en GLB, añadir su manifiesto a la extracción de colisionadores y regenerar los datos; la prueba de deriva fija su SHA-256.
5. Si un puente debe tener parapeto, dibujarlo con `hasDeckParapet`; la colisión aparece sola.
6. Fijar lo medido en una prueba como `tests/unit/domain/collision/pilots.test.ts`.
