# Referencias a nivel de calle · CAP-A1

Levantamiento documental del 18 de noviembre de 2026 para el corredor Plaza de Bolívar–Ciudad Victoria. Hay fotos con licencia de 2015–2023 y una consulta de panoramas de 2024. Los tramos 5 y 6 tienen una [sección provisional de implementación](#sección-provisional-para-cap-c1-y-cap-c2). La [verificación de campo](#evidencia-de-campo-para-cerrar-cap-a1) sigue abierta.

**Entrega de CAP-A1 al prototipo.** El coordinador pidió iniciar CAP-C1 y CAP-C2 con los valores de CAP-A1. La sección provisional y los puntos de control de rasante son entradas estimadas (E). Las medidas de campo, las fotos a pie con licencia que faltan y los accesos sin verificar mantienen su estado pendiente (P). Los conteos visibles por dirección son observaciones puntuales y las cotas de esos umbrales siguen pendientes.

## Fuentes fotográficas

Los puntos son de la **foto**, en metros del proyecto con x hacia el este y z hacia el sur. Se convirtieron las coordenadas del visor con `projectToLocal` y el origen del [registro](REGISTRO-CORREDOR.md#1-extremos). Los rumbos se estiman en grados desde el norte a partir del cono del visor, la dirección de la vía y los hitos visibles. El punto y el rumbo son aproximados. Los enlaces conservan el encuadre cuando se giró el panorama.

| Ref. | Fecha de toma | Autor | Captura | Latitud, longitud | Punto (x; z) | Rumbo | Licencia | Foto |
|---|---|---|---|---|---|---|---|---|
| F1 | 2015-07-07 | humano | A pie, filtro de Mapillary | 4,81426611; −75,69461243 | (2,8; 6,1) | SSE ≈ 155° | CC BY-SA 4.0 | [Plaza de Bolívar](https://www.mapillary.com/app/?pKey=217881956370244) |
| F2 | 2016-04-29 | humano | A pie, filtro de Mapillary | 4,8114382; −75,6923338 | (255,3; 320,6) | ONO ≈ 290° | CC BY-SA 4.0 | [Plaza Ciudad Victoria](https://www.mapillary.com/app/?pKey=376507166904591) |
| B1 | 2023-09-30 | Siatodo, Bicimapeo PEI | Bicicleta, panorama | 4,8138065; −75,6942771 | (40,0; 57,2) | E ≈ 98° | CC BY-SA 4.0 | [Carrera 8 × Calle 19](https://www.mapillary.com/app/?pKey=334339182404216) |
| B2 | 2023-09-30 | Siatodo, Bicimapeo PEI | Bicicleta, panorama | 4,8137525; −75,6933496 | (142,8; 63,2) | E ≈ 97° | CC BY-SA 4.0 | [Carrera 8 desde Calle 18](https://www.mapillary.com/app/?pKey=2951186251681731) |
| B2a | 2023-09-30 | Siatodo, Bicimapeo PEI | Mismo panorama de B2 | 4,8137525; −75,6933496 | (142,8; 63,2) | SE ≈ 145° | CC BY-SA 4.0 | [Frente norte, costado de Calle 18](https://www.mapillary.com/app/?pKey=2951186251681731&x=0.19767780987111686&y=0.49767099888451194&zoom=0&focus=photo) |
| B3 | 2023-09-30 | Siatodo, Bicimapeo PEI | Bicicleta, panorama | 4,8137033; −75,6930911 | (171,4; 68,7) | SSO ≈ 196° | CC BY-SA 4.0 | [Frente norte, sector central](https://www.mapillary.com/app/?pKey=6553671901383230&x=0.3413282356189091&y=0.5031372678674534&zoom=0&focus=photo) |
| B4 | 2023-09-30 | Siatodo, Bicimapeo PEI | Bicicleta, panorama | 4,8136566; −75,6927769 | (206,2; 73,9) | S ≈ 177° | CC BY-SA 4.0 | [Frente norte hacia Calle 17](https://www.mapillary.com/app/?pKey=310704228363552&x=0.2652843348816414&y=0.5105161149135695&zoom=0&focus=photo) |
| B5 | 2023-09-30 | Siatodo, Bicimapeo PEI | Bicicleta, panorama | 4,8136484; −75,6925781 | (228,2; 74,8) | SSO ≈ 208° | CC BY-SA 4.0 | [Giro hacia Calle 17](https://www.mapillary.com/app/?pKey=1328887478017631&x=0.3517712023625473&y=0.5191187871188173&zoom=0&focus=photo) |
| H1 | 2016-11-23 | anferas | Método sin confirmar, nocturna | 4,81316344; −75,69261542 | (224,1; 128,7) | N ≈ 006° | CC BY-SA 4.0 | [Calle 17, mitad de cuadra](https://www.mapillary.com/app/?pKey=1150499442132577) |
| V1 | 2022-01-26 | kaart_2, Kaart | Cámara vehicular | 4,81195861; −75,69280051 | (203,6; 262,7) | NNO ≈ 340° | CC BY-SA 4.0 | [Cruce Calle 17 × Carrera 10](https://www.mapillary.com/app/?pKey=493264722183905) |
| V2 | 2022-01-26 | kaart_2, Kaart | Cámara vehicular | 4,81186085; −75,69274549 | (209,7; 273,6) | E ≈ 90° | CC BY-SA 4.0 | [Entorno del acceso a Victoria](https://www.mapillary.com/app/?pKey=530032825010453) |

Las fotos se enlazan a su ficha original para conservar la atribución. [Licencia de Mapillary](https://help.mapillary.com/hc/en-us/articles/115001770409-CC-BY-SA-license-for-open-data) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) · [Levantamiento Bicimapeo PEI](https://www.siclas.org/experiencia-de-mapeo-en-pereira/).

## Cobertura de las seis cámaras

Las posiciones y los objetivos del modelo están en [cameras.json](cameras.json). En 05 y 06, las fotos aportan puntos de comparación desde el suelo para vistas elevadas.

| Cámara | Referencias | Qué permiten contrastar | Evidencia a pie pendiente |
|---|---|---|---|
| 01 · Salida de Bolívar | B1, F1 | B1 está a ≈ 5 m de la cámara y mira al este. F1 muestra el interior de la plaza desde el suelo. | P · Salida exacta por Carrera 8 mirando al este. |
| 02 · Cruce de Calle 18 | B2, B2a | B2 está a ≈ 9 m del objetivo. Se ven pavimento de piezas, línea discontinua y el frente comercial. | P · Desde el cruce, con el vano y el sardinel libres de oclusiones. |
| 03 · Esquina de Calle 17 | B4, B5 | B5 está a ≈ 2 m del punto de cámara, con vista oblicua hacia el giro. Se ven cruce, sardinel y frente de esquina. | P · Mirada a pie siguiendo Calle 17 hacia Carrera 9. |
| 04 · Megabús, Carrera 10 | V1, V2 | V1 está a ≈ 5 m y muestra el cruce en rumbo NNO. V2 está a ≈ 11 m y muestra hacia el este una entrada peatonal a Victoria. | P · Desde la intersección, orientada hacia Ciudad Victoria. |
| 05 · Oblicua de la manzana | B2a, B3, B4, B5 | Desde el nivel de calle se aprecia el ritmo del frente norte. La esquina NE permite relacionarlo con el frente este. | P · Toma a pie diagonal de ambos frentes, con detalle de accesos. |
| 06 · Aérea del corredor | F1, B1, B2, B5, V1, F2 | F1 y F2 son anclas a pie en las dos plazas. Las referencias intermedias documentan hitos del recorrido. | Anclas a pie documentadas. P · Continuidad a pie entre las plazas. |

## Medidas y observaciones de los tramos 5 y 6

**D** identifica observaciones visibles o datos documentales expresamente citados (p. ej., OSM). Una dimensión fotográfica solo es D si la imagen permite medirla con escala citada. **E** identifica una estimación con método. **P** identifica un valor sin respaldo suficiente. Ninguna toma permitió medir dimensiones con escala controlada.

| Medida u observación | Carrera 8, Calle 19–17 (tramo 5) | Calle 17, Carrera 8–9 (tramo 6) |
|---|---|---|
| Calzada | E · 3,5 m en el modelo para un carril. P · Ancho real. [OSM, vía 402784719](https://www.openstreetmap.org/way/402784719) · [Registro §5](REGISTRO-CORREDOR.md#5-datos-de-calle-y-andén). | E · 10 m en el modelo por tipo de vía. P · Ancho real. [OSM, vía 543034162](https://www.openstreetmap.org/way/543034162) · [Registro §5](REGISTRO-CORREDOR.md#5-datos-de-calle-y-andén). |
| Ciclorruta | D · OSM indica carril derecho con línea discontinua del lado de la calzada (`marking:left=dashed_line`, `separation:left=no`) y sardinel del lado peatonal (`separation:right=kerb`). B2 muestra la línea. B5 muestra elementos de separación en el cruce. P · Ancho y separación por toda la longitud. [OSM](https://www.openstreetmap.org/way/402784719). | P · OSM no documenta ciclorruta para la vía. La evidencia de la esquina por sí sola no da continuidad ni ancho. B5 · [OSM](https://www.openstreetmap.org/way/543034162). |
| Andén lado norte / sur | P / P · Anchos por lado para el tramo. El antecedente de una subcuadra se detalla abajo. B1–B5 · [Estudio UAN, tabla 10](https://repositorio.uan.edu.co/bitstream/123456789/8835/3/2023_AlexandraBocanegra.pdf#page=34). | — |
| Andén lado oeste / este | — | P / P · Anchos por lado. B5 · H1. |
| Altura de sardinel | D · B2a y B5 muestran borde elevado en los puntos fotografiados. P · Altura. | D · B5 muestra el borde en el empalme con Carrera 8. P · Altura y continuidad. |
| Pavimento | D · Calzada de piezas aparejadas en B1, B2 y G1–G3. D · B3 y B4 muestran piezas en el borde peatonal del frente norte. P · Continuidad fuera de encuadre. | D · OSM indica `surface=paving_stones` y B5 muestra piezas en el giro. En G4–G7 (2024), la calzada interior se ve gris continua, con juntas y parches, y el andén muestra bandas rojizas. P · Material exacto y punto de transición. [OSM](https://www.openstreetmap.org/way/543034162) · [Consulta de 2024](#consulta-de-accesos-y-pavimento-en-2024). |
| Arbolado y mobiliario | D · Árboles junto al borde y una luminaria curva en B2a. Semáforo en el cruce en B4. P · Posiciones de los objetos, conteo y dimensiones. B2a · B3 · B4. | D · B5 muestra elementos flexibles de separación y señalización junto al cruce. P · Inventario, posiciones y dimensiones de arbolado y mobiliario del tramo. B5 · H1. |

El [diagnóstico de campo de la UAN, 2023](https://repositorio.uan.edu.co/bitstream/123456789/8835/3/2023_AlexandraBocanegra.pdf) informó 3,32 m para su «andén 2» y 2,90 m para «andén 1» en la tabla 10 (p. 34). Para el segundo valor, el texto de la p. 41 da 2,8 m. Abarca solo Carrera 8 entre Calles 17 y 18. La asignación geográfica de cada lado y los anchos del tramo completo quedan P. Las cifras son antecedente documental y las fotos de la tesis quedan fuera de las referencias fotográficas de la tarjeta. [Ficha de la tesis y licencia](https://kujane.minciencias.gov.co/Record/UAntonioN2_5a36f424c431153700fb8d1ccca04e54).

## Sección provisional para CAP-C1 y CAP-C2

Los parámetros de esta tabla son **E para el prototipo**. Los anchos reales, la altura real de sardinel y las cotas de umbral siguen **P**. Las estaciones `s` se miden sobre los nodos del recorrido, desde el inicio de cada tramo en el sentido del paseo. Las huellas y ejes se toman de [world.json](../../../../public/data/pereira-ampliada/world.json).

| Tramo y límite | Calzada | Ciclorruta | Andén por lado | Sardinel | Pavimento y cruces |
|---|---|---|---|---|---|
| 5a · Carrera 8, Calle 19 → Calle 18, s 0–94,6 m | E · 3,5 m para un carril, centrado en el eje editable. Base del modelo y etiqueta `lanes=1`. | D · Carril derecho hacia el este, línea discontinua hacia el tráfico y sardinel hacia el andén. E · Reserva de 1,5 m a la derecha del carril motor. OSM y foto B2. | E · 2,5 m norte y 2,0 m sur, desde el borde de calzada o ciclorruta. La reserva cabe en la comprobación de huellas. | E · 0,15 m por el valor por defecto de CAP-C2. | D · Se ven piezas en B1 y B2. D · Cruce peatonal documentado en Calle 18. [Instituto de Movilidad](https://www.pereira.gov.co/publicaciones/5391/respeto-por-las-zonas-peatonales-y-cruces-seguros-es-el-llamado-desde-el-instituto-de-movilidad/). |
| 5b · Carrera 8, Calle 18 → Calle 17, s 94,6–187,7 m | E · Continuar 3,5 m del mismo carril. Misma vía OSM. | D y E · Conservar el carril, lado y reserva de 5a. Los elementos flexibles de B5 están documentados solo en el giro. | E · 2,5 m norte y 2,0 m sur. La huella de esquina en s = 102 m limita el lado sur. Mantener las mediciones UAN como antecedente puntual. | E · 0,15 m por el valor por defecto de CAP-C2. | D · B2–B5 muestran pavimento de piezas y el rebaje localizado en el giro de Calle 17. |
| 6 · Calle 17, Carrera 8 → Carrera 9, s 0–96,0 m | E · 4,0 m centrados en el eje. Referencia histórica de dos franjas de 2,0 m en el POT y ajuste al espacio de las huellas. El ancho actual del modelo, 10 m, invade huellas. | P · Presencia y ancho. Render provisional sin banda dedicada mientras falta evidencia longitudinal. | E · 1,4 m este y 1,6 m oeste. Reservas redondeadas dentro del espacio mínimo muestreado por lado. | E · 0,15 m por el valor por defecto de CAP-C2. | D · Piezas en el giro (B5) y superficie gris continua en los puntos interiores (G4–G7), con etiqueta OSM de adoquín para la vía. P · Material exacto, límite del cambio y rebaje en Carrera 9. |

Fuentes por vía. [Carrera 8 en OSM](https://www.openstreetmap.org/way/402784719) · [Calle 17 en OSM](https://www.openstreetmap.org/way/543034162) · [Tarjetas CAP-C1 y CAP-C2](../../../../handoffs/2026-11-18-CENTRO-A-PIE-1-tarjetas.md).

El Anexo O del POT 2015–2028 publica perfiles **propuestos** de 14,40 m para Carrera 8, Calles 14–24 (p. 53), y 12,40 m para Calle 17, Carreras 5–9 (p. 14). Ambos prevén franjas peatonales y de amoblamiento más anchas que las reservas de este modelo. El perfil histórico de Carrera 8 omite el carril ciclista que sí registran OSM y B2. Las redes peatonal y ciclista consultadas tampoco aportan un ancho directamente atribuible a estas cuadras. La capa de límites viales del IGAC está identificada, con geometría del tramo sin confirmar. [Anexo O](https://www.pereira.gov.co/loader.php?idFile=174848&lFuncion=exposeDocument&lServicio=Tools2&lTipo=descargas&tmp=2a2c399bb15ebfbdc70e0cde5fcc3715&urlDeleteFunction=https%3A%2F%2Fwww.pereira.gov.co%2Floader.php%3FlServicio%3DTools2%26lTipo%3Ddescargas%26lFuncion%3DdeleteTemporalFile%26tmp%3D2a2c399bb15ebfbdc70e0cde5fcc3715) · [Red peatonal](https://www.datos.gov.co/resource/mqi2-ipey.json) · [Red ciclista](https://www.datos.gov.co/resource/pssu-5azy.json) · [IGAC, límite vial](https://mapas.igac.gov.co/server/rest/services/carto/carto1000pereiradosquebradaslavirginia/MapServer/9).

### Estimaciones con Google Earth

Regla de Google Earth en vista cenital, perpendicular al eje de la vía. Los extremos se escogieron sobre la primera y la última barra visible de cada cebra. Se registra la lectura de la regla y se redondea a un decimal para el análisis. Las longitudes son **E**, con incertidumbre visual en los extremos y alcance local al cruce. La demarcación sirve para contrastar el orden de magnitud de la sección. [Método de medición de Google Earth](https://support.google.com/earth/answer/9010337?co=GENIE_PLATFORM%3DDesktop&hl=es).

| Tramo | Referencia transversal | Fecha indicada por el visor | Lectura | Estimación E |
|---|---|---|---:|---:|
| 5a | Cebra de Carrera 8 al oeste de Calle 18, rumbo ≈ 189° | 2024-01-17 | 5,13 m | ≈ 5,1 m |
| 5b | Cebra de Carrera 8 al este de Calle 18, rumbo ≈ 188° | 2024-01-17 | 4,74 m | ≈ 4,7 m |
| 5b | Cebra de Carrera 8 al oeste de Calle 17, rumbo ≈ 184° | 2022-11-24, selector histórico | 4,48 m | ≈ 4,5 m |
| 6 | Cebra del brazo de Calle 17 al norte de Carrera 9, rumbo ≈ 96° | 2024-01-17 | 4,17 m | ≈ 4,2 m |

Vistas para repetir los cortes. [Carrera 8 × Calle 18](https://earth.google.com/web/@4.81374,-75.69343,1420a,110d,35y,0h,0t,0r) · [Carrera 8 × Calle 17, imagen histórica](https://earth.google.com/web/search/4%2e81343,+-75%2e69284/@4.81362774,-75.69262811,1411.83864955a,111.45946448d,35y,0h,0t,0r/data=Cj4iJgokCT61e4A0WjhAETu1e4A0WjjAGRVV0Jt4wklAIbSenYA10UvAKhAIARIKMjAyMi0xMS0yNBgBQgIIAUICCABKDQj___________wEQAA) · [Calle 17 × Carrera 9](https://earth.google.com/web/@4.81282,-75.69269,1411a,120d,35y,0h,0t,0r).

Para CAP-C2, las cebras de Carrera 8 dan una referencia local de **4,5–5,1 m** y la de Calle 17, de **≈ 4,2 m**. Se mantienen **5,0 m agregados** en Carrera 8 y **4,0 m de calzada** en Calle 17 como secciones iniciales E. En Carrera 8, la división de 3,5 m de calzada y 1,5 m de reserva ciclista sigue basada en el carril OSM, la referencia de calle y el espacio entre huellas. Los andenes conservan las reservas E de la tabla porque las sombras y las cubiertas impiden identificar ambos bordes de cada andén. Las rampas, escalones y altura de sardinel se verifican con evidencia a nivel de suelo. Estas lecturas de cruces no cambian los valores P de anchos reales.

### Comprobación contra las huellas

Se interpoló el punto de cada estación entera en el eje editable. Desde ese punto se cortaron las aristas de las huellas con una perpendicular de hasta 15 m por lado y se conservó la intersección más próxima. La distancia de la tabla es del eje a la huella intersectada. El espacio para andén resulta de descontar el ancho vial de ese lado y 0,10 m de margen. Donde el corte no encuentra huella, se conserva la reserva nominal. Aplicar cada sección dentro de los cruces de la tabla, ya que ambos IDs OSM continúan fuera de estos intervalos.

| Tramo | Estaciones interiores comprobadas | Menor distancia a huella por lado | Espacio mínimo para andén por lado | Margen mínimo calculado con la sección propuesta |
|---|---|---|---|---|
| 5a | s 5–89 m, 85 cortes | Norte 5,49 m (s 5), sur 6,79 m (s 89) | Norte 3,64 m, sur 3,44 m | ≈ 1,24 m |
| 5b | s 101–182 m, 82 cortes | Norte 6,51 m (s 152), sur 5,76 m (s 102) | Norte 4,66 m, sur 2,41 m | ≈ 0,51 m |
| 6 | s 5–90 m, 86 cortes | Este 3,59 m (s 82), oeste 3,85 m (s 9) | Este 1,49 m, oeste 1,75 m | ≈ 0,19 m |

En Calle 17, los 5 m a cada lado de la sección actual exceden en hasta ≈ 1,41 m la distancia muestreada a una huella. Para reproducir, medir desde Carrera 8 hacia Carrera 9 hasta s = 82 m, punto (217,58; 156,88), y cortar hacia el este contra `bld_osm_w1576708264`. Al implementar, comprobar el margen de 0,10 m sobre la malla completa, incluidas transiciones y esquinas excluidas del muestreo de interiores. Limitar el andén por la huella editable local y resolver junto con el empalme los extremos de cada sección.

### Rasantes y accesos pendientes

| Punto de control | (x; z) en m | Cota y de origen | Uso en CAP-C1 |
|---|---|---|---|
| Carrera 8 × Calle 19 | (40,2; 52,1) | E · 6,37 m | Extremo del 5a. Empalme a nivel. |
| Carrera 8 × Calle 18 | (133,9; 64,9) | E · 1,30 m | Unión 5a/5b y cruce peatonal. |
| Carrera 8 × Calle 17 | (226,5; 75,4) | E · −1,65 m | Cota compartida en el giro 5b/6. Rebaje visible, medidas P. |
| Calle 17 × Carrera 9 | (216,1; 170,8) | E · −7,17 m | Extremo del 6 y unión con el siguiente tramo. |

Las cotas provienen de la cuadrícula de origen del [registro §§2 y 4](REGISTRO-CORREDOR.md#21-empalmes-del-recorrido). Sirven como puntos de comprobación del perfil generado. Las fotos carecen de escala vertical, por lo que no aportan puntos de rasante de tipo `reference`. Usar la superficie compartida de CAP-C1 para calzada, andenes y recorrido. Los conteos visibles de 2024 sirven de referencia por dirección. Las cotas por puerta, los vanos tapados y las asociaciones dudosas a huellas conservan clase P. Para la manzana, dejar en la superficie del andén el borde transitable provisional y reservar los cambios de acceso hasta tener medidas verificables. Mantener el inventario preciso de árboles y mobiliario P, con las observaciones puntuales de la tabla anterior como contexto.

## Consulta de accesos y pavimento en 2024

Google Street View se consultó en el visor. Los enlaces sirven para repetir la inspección. Las letras **D** y **P** indican lo visible y lo pendiente en cada vano, respectivamente. «Sin rampa visible» se limita al lado exterior del vano consultado. El punto (x; z) identifica la cámara, no la puerta ni un punto de altura para CAP-C1. La correspondencia entre portales y huellas de edificios sigue P cuando el panorama y el mapa abierto no permiten resolverla.

| Ref. | Captura y rumbo | Punto (x; z) | Observación |
|---|---|---|---|
| [G1](https://www.google.com/maps/@?api=1&map_action=pano&pano=nA9APrj4C1ePjTxvcUzevw&heading=185&pitch=-12) | 2024-03 · 185° | (148,9; 62,6) | D · Voladizo curvo, sardinel y piezas de calzada junto a Calle 18. P · Puertas cubiertas por puestos. |
| [G2](https://www.google.com/maps/@?api=1&map_action=pano&pano=Bg6GEhKDeFasWNcb39vgew&heading=185&pitch=-12) | 2024-03 · 185° | (179,4; 66,2) | D · Fachadas comerciales con paños acristalados y pavimento de piezas en Carrera 8. P · Umbrales tapados por puestos y vehículo. |
| [G3](https://www.google.com/maps/@?api=1&map_action=pano&pano=mX4xRsb1k7Uy63LJavwKWQ&heading=185&pitch=-12) | 2024-03 · 185° | (210,2; 70,1) | D · Dos fachadas comerciales contiguas, sardinel y línea discontinua. P · El detalle de planta baja queda tapado. |
| [G4](https://www.google.com/maps/@?api=1&map_action=pano&pano=YmGbE7u34fHXW_6qWz1gSg&heading=277&pitch=-12) | 2024-02 · 277° | (223,2; 94,8) | D · Vano central del local de ropa entre el local de esquina y la zapatería, 0 escalones visibles y sin rampa visible en el umbral exterior. P · Vanos laterales. |
| [G5](https://www.google.com/maps/@?api=1&map_action=pano&pano=Pt8FFCOJhhnq6kd7SJVNVA&heading=277&pitch=-12) | 2024-02 · 277° | (220,9; 117,3) | D · Calle 17 n.º 8-38, puerta del Edificio Valle, 1 peldaño visible y sin rampa visible. D · Calle 17 n.º 8-34, acceso de comercio, 0 escalones visibles y sin rampa visible en el borde exterior iluminado. |
| [G6](https://www.google.com/maps/@?api=1&map_action=pano&pano=m6SXSMlHEjX-phRp30PXoA&heading=275&pitch=-14) | 2024-02 · 275° | (219,8; 127,1) | D · El centro comercial de fachada amarilla tiene varios vanos. P · Umbrales de los vanos y del n.º 8-48 parcialmente tapados. |
| [G7](https://www.google.com/maps/@?api=1&map_action=pano&pano=7l3x8svfT0Xy23wRSH7V4g&heading=277&pitch=-12) | 2024-02 · 277° | (217,5; 152,0) | D · Calle 17 n.º 8-70, un resalto bajo visible en el borde exterior. P · Rampa y continuidad al interior. La escalera que baja dentro del local queda fuera del conteo exterior. |

La ortoimagen AMCO distribuida por IGAC se abrió a resolución nativa nominal de 0,08 m por píxel. Permite distinguir cubiertas, cruces y parte de la demarcación. En las muestras de Carrera 8, doseles, puestos y sombra ocultan partes de los bordes. En Calle 17, el corredor entre fachadas queda mayormente en sombra y el borde de cubierta no da el borde del andén. Las consultas a la capa vectorial de límites viales no devolvieron geometría utilizable. Los anchos y alturas de campo conservan su clase P. [Ficha y licencia CC BY 4.0](https://www.colombiaenmapas.gov.co/?b=igachibrido&l=878&u=0&t=23&servicio=897) · [Carrera 8, corte de 914 × 556 px](https://mapas2.igac.gov.co/image2/rest/services/orto/orto6600100066170000pereiradosquebradas/ImageServer/exportImage?bbox=-75.69408,4.81356,-75.69342,4.81396&bboxSR=4326&imageSR=4326&size=914,556&adjustAspectRatio=false&format=png&f=image) · [Calle 17, corte de 498 × 514 px](https://mapas2.igac.gov.co/image2/rest/services/orto/orto6600100066170000pereiradosquebradas/ImageServer/exportImage?bbox=-75.69285,4.81280,-75.69249,4.81317&bboxSR=4326&imageSR=4326&size=498,514&adjustAspectRatio=false&format=png&f=image).

## Frentes y accesos de la manzana

Inventario de 18 IDs únicos del [registro §4](REGISTRO-CORREDOR.md#4-manzana-de-referencia), en el orden de los frentes. Los intervalos se leen de `world.json` y sirven para localizar cada huella. Una fuente de búsqueda indica dónde mirar y puede cubrir varios edificios. La asignación individual requiere que se vea la fachada y se pueda deslindar de las vecinas.

| Edificio | Frente y localizador (m) | Fuente y lectura del frente | Familia | Escalones / rampa |
|---|---|---|---|---|
| `bld_osm_w806196715` | Norte, x 147,5–161,5 | B2a · Frente occidental visible en conjunto. P · deslinde. | P | P / P, puestos y toldos delante. |
| `bld_osm_w806196634` | Norte, esquina de Calle 18, x 137,8–147,5 | B2a · Se distingue el borde del edificio de esquina. P · fachada completa. | P | P / P, planta baja parcialmente tapada. |
| `bld_osm_w806196576` | Norte, tras 715 | B2a · P, huella interior respecto a la línea de fachada. | P | P / P, acceso sin localizar. |
| `bld_osm_w806196391` | Norte, x 161,5–173,0 | B3 · Fachadas comerciales contiguas. P · límite de cada local respecto a la huella. | P | P / P, planta baja tapada. |
| `bld_osm_w806196926` | Norte, x 173,0–182,2 | B3 · Fachadas comerciales contiguas. P · deslinde. | P | P / P, planta baja tapada. |
| `bld_osm_w806196526` | Norte, x 182,3–197,7 | B3 y B4 · Encuadres laterales del sector. P · fachada individual. | P | P / P. |
| `bld_osm_w806196927` | Norte, x 197,7–208,4 | B4 · Paños de vidrio de dos niveles. P · deslinde con la esquina. | P | P / P. El vano central muestra cero peldaños visibles, con parte del umbral ocluida. Asignación al ID P. |
| `bld_osm_w806196928` | Norte y este, esquina NE | B4 y B5 · Esquina de dos niveles, zócalo comercial acristalado y franja horizontal sobre los vanos. | E · `commercial_gallery` a partir de la planta baja visible. | P / P. El rebaje del cruce corresponde al espacio público. |
| `bld_osm_w806196710` | Este, z 99,0–110,1 | B5 y H1 · P, sin deslinde visual. | P | P / P. |
| `bld_osm_w806196711` | Este, z 110,2–121,0 | H1 y G5 · Fachada comercial diurna en ese intervalo. P · Límite y correspondencia de los portales 8-34 y 8-38 con la huella. | P | Véanse los dos conteos de G5 por dirección. P · Asignación al ID. |
| `bld_osm_w806196802` | Este, tras 711 | H1 · P, huella retranqueada detrás de la que da a calle. | P | P / P, acceso sin localizar. |
| `bld_osm_w806196801` | Este, z 121,0–125,3 | H1 · P, iluminación nocturna y sin deslinde. | P | P / P. |
| `bld_osm_w806196798` | Este, z 125,3–129,3 | H1 · P, iluminación nocturna y sin deslinde. | P | P / P. |
| `bld_osm_w806196796` | Este, z 129,3–138,1 | H1 · P, foto tomada al norte de la mayor parte de la huella y orientada al norte. | P | P / P. |
| `bld_osm_w806196795` | Este, z 138,1–146,7 | P · Falta toma diurna de fachada. H1 orienta al norte desde z ≈ 129 m. | P | P / P. |
| `bld_osm_w806196706` | Este, z 146,7–149,1 | P · Falta toma diurna de fachada. | P | P / P. |
| `bld_osm_w806196705` | Este, tras 842 | P · La huella queda detrás de 842 respecto a la calle. | P | P / P, acceso sin localizar. |
| `bld_osm_w806196842` | Este, extremo hacia Carrera 9, z 149,1–163,4 | G7 · Consulta diurna del sector del n.º 8-70. P · Deslinde exacto y foto a pie con licencia. | P | G7 · 1 resalto visible en 8-70. P · Rampa y asignación al ID. |

## Nombres consultados

| Nombre | Resultado en CAP-A1 |
|---|---|
| «plaza Botío» | Descartado para el lote. La consulta por el nombre y sus variantes carece de punto, foto y fuente coincidentes. |
| «cerco Umbalá» | Descartado para el lote. La consulta por el nombre y sus variantes carece de punto, foto y fuente coincidentes. |
| «plazas de descanso del vectorio» | Descartado para el lote. La consulta por el nombre y sus variantes carece de punto, foto y fuente coincidentes. |

La Alcaldía identifica Plaza de Bolívar, Plaza Ciudad Victoria y Parque Lineal Egoyá. Para asociar cualquiera de los tres nombres consultados harían falta ubicación y evidencia independiente. [Plazas y parques de Pereira](https://www.pereira.gov.co/portaldeninos/publicaciones/5360/plazas-y-parques/) · [Parque Lineal Egoyá](https://www.pereira.gov.co/publicaciones/5223/fuentes-de-agua-del-parque-lineal-egoya-fueron-reparadas/).

## Evidencia de campo para cerrar CAP-A1

| Pendiente | Dónde levantarlo | Evidencia a entregar |
|---|---|---|
| Fotos de las vistas a pie | 01 Carrera 8 × Calle 19 hacia el este, 02 Carrera 8 × Calle 18 hacia el este, 03 Carrera 8 × Calle 17 hacia Carrera 9, 04 Calle 17 × Carrera 10 hacia Victoria, 05 esquina Carrera 8 × Calle 18 hacia el sureste. Para 06, completar con la secuencia del corredor entre las dos plazas. | Archivo original o enlace de Commons/Mapillary, autor, fecha, permiso de uso, posición y rumbo. |
| Fachadas y umbrales por entrada | Frente norte por Carrera 8, Calle 18 → 17. Frente este por Calle 17, Carrera 8 → 9. Volver sobre los vanos que aparecen tapados en G1–G7 y localizar los accesos de las tres huellas retranqueadas. | Una toma frontal por fachada con ambos límites visibles y detalle del piso de cada puerta. Dirección o ID, escalones contados, rampa sí/no y diferencia vertical con escala. |
| Sección 5a | Estación 60 m de Carrera 8, (99,65; 60,19), entre Calles 19 y 18. | Corte perpendicular con ancho de calzada, bici y ambos andenes. Perfil del sardinel, referencia métrica y pavimento. |
| Sección 5b | Estación 152 m de Carrera 8, (190,96; 71,34), entre Calles 18 y 17. | Mismas medidas para comparar con 5a. Registrar los puntos de árboles y mobiliario fijo observados. |
| Sección 6 | Estaciones 40 m, (222,14; 115,12), y 82 m, (217,58; 156,88), de Calle 17. | Calzada, ambos andenes, sardinel, pavimento y posición de su transición si se observa. Confirmar presencia de bici y rebaje de Carrera 9. |

Para cada corte, registrar los extremos y la medida observada en metros. Si el corte cambia de lugar por una oclusión, registrar el punto alternativo y su referencia visible. Las estaciones son puntos propuestos de levantamiento localizados en el eje del proyecto.
