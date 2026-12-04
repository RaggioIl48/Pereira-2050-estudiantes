# CENTRO-A-PIE-1 · Registro del corredor Plaza de Bolívar – Ciudad Victoria

**Fase 1 (levantamiento con datos del repositorio).** Claude Code, 18/11/2026, base `c549afe` en `claude/unity-visual-port`.
Sin cambios de código. Las fotos a pie, anchos de andén medidos y niveles de umbral quedan **pendientes**: requieren visita o fuentes fotográficas con licencia (tarjeta CAP-A1).

Clases de dato usadas en todo el registro:

- **D · directo**: valor tal cual en `public/data/pereira-ampliada/world.json` o en la etiqueta OSM de `.cache/osm/roads.json`.
- **E · estimado**: derivado o interpolado por el proyecto (cuadrícula de terreno de 10 m sobre fuentes de ~30 m; alturas `levels × 3 m`; anchos por tipo de vía).
- **P · pendiente**: falta el dato y no se inventa.

Coordenadas del proyecto: x este, z sur, y arriba, en metros respecto al origen `4.8143212, -75.694638`. Las cotas `y` son relativas a 1.419,3 m s. n. m. y salen de la cuadrícula **de origen**, no del terreno acondicionado ni de la superficie visible.

## 1. Extremos

| Extremo | ID | Centroide (x, z) | Cota y | Clase |
|---|---|---|---|---|
| Plaza de Bolívar | `area_osm_r6038748` | (−1,24; 1,11) | 0,0 | D (huella), E (cota) |
| Plaza Ciudad Victoria | `area_osm_r6038771` | (243,48; 336,06) | −16,6 | D (huella), E (cota) |

Distancia en línea recta: 414,8 m. Desnivel de origen: unos 17 m de bajada hacia Ciudad Victoria.

## 2. Recorrido verificado sobre el mapa de la aplicación

Ruta más corta por el grafo vial editable (`junctions`), excluyendo puentes y túneles; método en la sección 9. Longitud: **554,2 m**.

| # | Tramo | Road ID | Tipo / ancho modelo | Etiquetas OSM relevantes | Largo | Pendiente media de origen |
|---|---|---|---|---|---|---|
| 1 | Calle 20, salida oeste de la plaza | `road_osm_755997615` | calle / 8 m | `oneway`, `surface=paving_stones` | 36,6 m | −15,6 % |
| 2 | Carrera 8 | `road_osm_402784713` | avenida / 7 m | `lanes=2`, `oneway` | 23,5 m | −8,9 % |
| 3 | Carrera 8 (frente sur de la plaza) | `road_osm_756011332` | avenida / 7 m | `lanes=2`, `oneway` | 37,9 m | 1,3 % |
| 4 | Carrera 8 | `road_osm_756011331` | avenida / 7 m | `lanes=2`, `oneway` | 29,2 m | 16,8 % |
| 5 | **Carrera 8, Calle 19 → Calle 17** | `road_osm_402784719` | avenida / **3,5 m** | `lanes=1`, `oneway`, `lit`, **ciclorruta a la derecha separada por bordillo** | 187,7 m | −4,5 % |
| 6 | **Calle 17, Carrera 8 → Carrera 9** | `road_osm_543034162` | calle / 10 m | `tertiary`, `oneway`, `surface=paving_stones` | 96,0 m | −6,3 % |
| 7 | Calle 17, Carrera 9 → Carrera 10 | `road_osm_511380725` | calle / 10 m | `tertiary`, `oneway` | 90,8 m | −2,1 % |
| 8 | Calle 17 (cruce Megabús) | `road_osm_511380733` | calle / 10 m | — | 3,2 m | 0,0 % |
| 9 | Calle 17, llegada a la plaza | `road_osm_402788005` | calle / 10 m | — | 33,4 m | −4,8 % |
| 10 | Acceso de servicio a la plaza | `road_osm_540861347` | calle / 5 m | `service` | 16,0 m | −15,0 % |

Pendientes de origen en ventanas fijas (muestreo cada 5 m, interpolación bilineal; `perfil-corredor-origen.json`, 411 muestras):

- Máximo en 5 m: **20,1 %** en (−49,7; 41,1), cruce Calle 20 × Carrera 8. **E**, probable efecto de la cuadrícula.
- Máximo en 20 m: **18,2 %** en (113,3; 62,1), Carrera 8 antes de Calle 18. **E**, a comprobar contra la superficie visible.

Ninguno de estos valores es una medida de la calle real. Son alertas del modelo, igual que en `docs/evidence/G1/PERFILES-VIALES/README.md`.

### 2.1 Empalmes del recorrido

| Junction ID | Posición (x, z) | Cota y | Cruce |
|---|---|---|---|
| `jct_osm_7060936956` | (−44,6; −19,1) | 11,54 | Calle 20 × Calle 20 (`road_osm_402784714`) |
| `jct_osm_901471149` | (−49,7; 41,1) | 3,91 | Calle 20 × Carrera 8 (`road_osm_1057020549`, 3,5 m) |
| `jct_osm_901468064` | (40,2; 52,1) | 6,37 | Carrera 8 × Calle 19 |
| `jct_osm_901464083` | (133,9; 64,9) | 1,30 | Carrera 8 × Calle 18 (residencial `road_osm_76225650` y **peatonal** `road_osm_76462546`) |
| `jct_osm_903331855` / `jct_osm_881147792` | Calle 17 al norte del recorrido | 6,08 / 3,63 | Calle 17 × Carrera 6 / Carrera 7 (fuera del recorrido, delimitan la vista al girar) |
| `jct_osm_881262965` | (216,1; 170,8) | −7,17 | Calle 17 × Carrera 9 |
| `jct_osm_901466827` | (208,7; 261,2) | −9,85 | Calle 17 × **Megabús** (`road_osm_511380728`, `road_osm_540736100`) |
| `jct_osm_919619793` | (208,2; 264,4) | −9,82 | Calle 17 × Carrera 10 |
| `jct_osm_5231509176` | (204,1; 297,6) | −11,45 | Calle 17 × servicio `road_osm_1569651034` |
| `jct_osm_920038092` | (202,0; 315,0) | −13,82 | Calle 17 × peatonal `road_osm_78388738` (borde de Ciudad Victoria) |

Vías peatonales a menos de 60 m del recorrido: `road_osm_76462546` (Calle 18 peatonal, 6 m, `surface=asphalt`), `road_osm_1550877247` (sendero 3 m junto a Calle 18), `road_osm_78388738` (peatonal 6 m al oeste de Victoria), `road_osm_1568535777` (sendero 3 m al sur de Victoria). No hay escaleras (`highway=steps`) registradas en OSM dentro de ese radio: **P**.

## 3. Perímetro de CENTRO-A-PIE-1

Perímetro propuesto para aprobación del coordinador: franja de **30 m a cada lado del eje del recorrido** de la sección 2, más las dos plazas completas (`area_osm_r6038748`, `area_osm_r6038771`) y sus accesos. Fuera del perímetro no se cambia geometría.

## 4. Manzana de referencia

**Manzana Carrera 8 / Calle 17 / Carrera 9 / Calle 18.** Esquinas por junction:

| Esquina | Junction | (x, z) | Cota y de origen |
|---|---|---|---|
| NO | `jct_osm_901464083` | (133,95; 64,88) | 1,31 |
| NE | (fin de `road_osm_402784719`) | (226,5; 75,4) | −1,65 |
| SE | `jct_osm_881262965` | (216,1; 170,8) | −7,18 |
| SO | `jct_osm_901469523` | (122,38; 158,96) | −4,57 |

Por qué esta manzana:

1. **Lo que revela a pie.** Contiene el giro principal del paseo (Carrera 8 → Calle 17), donde aparece la vista hacia Ciudad Victoria. Su esquina NO toca el tramo peatonal de Calle 18. Tiene dos frentes sobre el recorrido.
2. **Relieve que pone a prueba el núcleo.** Baja unos 8,5 m de NO a SE en ~100 m. Obliga a resolver umbrales escalonados, zócalos y andenes con pendiente, que es el problema central del encargo.
3. **Calidad de referencias.** Sus 45 edificios traen `building:levels` en OSM (`heightSource: "levels"`, 0 estimados por defecto). Es la mejor cobertura de alturas del corredor; los edificios a menos de 14 m del tramo 5 tienen 35 de 69 con altura por defecto.
4. **Sección vial singular.** Carrera 8 lleva ciclorruta separada por bordillo a la derecha del sentido de circulación (hacia el este), es decir, **sobre el frente de esta manzana**. El ancho de 3,5 m del modelo solo cubre el carril: la sección real es mayor (**P**).

Inventario (D huella e ID; E altura = pisos × 3 m):

- 45 edificios, 6.325 m² construidos sobre 8.904 m² de manzana.
- Frente norte (Carrera 8): `bld_osm_w806196715` (21 m), `w806196634` (12 m), `w806196576` (21 m), `w806196391` (18 m), `w806196926` (6 m), `w806196526` (15 m), `w806196927` (6 m), `w806196928` (6 m, esquina NE).
- Frente este (Calle 17): `w806196928`, `w806196710` (6 m), `w806196711` (12 m), `w806196802` (15 m), `w806196801` (6 m), `w806196798` (6 m), `w806196796` (6 m), `w806196795` (6 m), `w806196706` (3 m), `w806196705` (9 m), `w806196842` (6 m, esquina SE).
- Más alto: `w806196714` (24 m, interior). Mayor huella: `w806196799` (655 m², 3 m).
- Tipología: OSM las marca `building=yes` (`otro`); la familia del kit **no** se puede asignar sin foto (**P**).

## 5. Datos de calle y andén

| Medida | Carrera 8 (tramo 5) | Calle 17 (tramo 6) | Clase |
|---|---|---|---|
| Ancho de calzada en el modelo | 3,5 m (1 carril) | 10 m | E (por tipo y carriles) |
| Ciclorruta | sí, derecha, bordillo | no consta | D (OSM) |
| Ancho real de calzada + ciclorruta | — | — | P |
| Ancho de andén norte / sur / este / oeste | — | — | P |
| Altura de sardinel | — | — | P (guía: geometría solo en el borde de la plaza) |
| Pavimento | — | adoquín (`paving_stones`) | D (OSM) |
| Arbolado y mobiliario observado | — | — | P |
| Niveles de acceso (umbral de cada puerta) | — | — | P |
| Perfil de fachada y silueta | — | — | P |

## 6. Nombres pendientes de identificación

«plaza Botío», «cerco Umbalá» y «plazas de descanso del vectorio» no aparecen en `world.json` (las áreas no traen nombre) ni se pueden confirmar con los datos del repositorio. **Quedan fuera de toda tarjeta** hasta que CAP-A1 los vincule a un punto con coordenadas, una foto con licencia y una fuente. Si el nombre no se confirma, se descarta y se registra.

## 7. Cámaras

`cameras.json` fija seis vistas (cuatro peatonales a 1,65 m, una oblicua de la manzana y una aérea del corredor). Las cotas usan la cuadrícula de origen; se ajustan al suelo de Caminar en la primera captura «antes» y el ajuste se registra.

## 8. Fuentes y licencias

- Geometría, alturas por pisos y etiquetas: © colaboradores de OpenStreetMap, ODbL 1.0 (`world.json`, `.cache/osm/roads.json`).
- Terreno: `public/data/pereira-ampliada/terrain.bin`, procedencia en `docs/LIMITATIONS.md`.
- Plazas documentadas por la Alcaldía de Pereira: <https://www.pereira.gov.co/portaldeninos/publicaciones/5360/plazas-y-parques/> (consulta pendiente en CAP-A1; no se usó para ninguna cifra de este registro).

## 9. Cómo se calculó

Análisis de solo lectura con Node sobre `world.json`: unión de nodos por `junctions`, Dijkstra por longitud excluyendo `bridge`/`tunnel` y penalizando `autopista`/`troncal`, nombres desde la caché OSM, cotas por interpolación bilineal de `terrain.bin`, inventario por centroide de huella dentro del cuadrilátero de esquinas. Los scripts quedaron fuera del repositorio; CAP-C1 los incorpora a `scripts/evidence/` si el coordinador lo aprueba.
