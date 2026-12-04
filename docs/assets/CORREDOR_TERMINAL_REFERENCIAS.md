# Corredor San Luis – Terminal – Calle 17 – Ciudad Victoria: referencias y delimitación

Consulta: 2026-12-03. Es una aproximación sobre datos abiertos, no cartografía oficial.

## Delimitación (coordenadas del modelo: x al este, z al sur, metros)

El corredor no es un polígono ni una manzana continua. De sur a norte:

| Tramo | Ubicación aproximada | Fuente |
| --- | --- | --- |
| San Luis Gonzaga (barrio) | x −136…141, z 2026…2299 | AMCO, capa de barrios |
| Las Gaviotas (barrio) | x −455…−237, z 1746…1947 | AMCO, capa de barrios |
| Barrio «Terminal» (residencial) | z ≈ 2087…2191, unos 700 m al sur de la terminal de buses | AMCO, capa de barrios |
| **Terminal de Transportes** (Calle 17 # 23-157) | x 90…220, z 1290…1520 | OSM relaciones 6775847 y 6784973 |
| **Antigua La 14** (Calle 17 # 19-230) | x −115…27, z 1200…1345 | OSM relación 6775854 |
| Calle 17: Cra. 17 Bis / 17 / 16 / Av. Belalcázar / Cra. 15 | z ≈ 995 / 945 / 895 / 820 / 735 | OSM (cruces calculados del dataset) |
| Puentes de la Av. 30 de Agosto | z ≈ 600…650 | OSM |
| Ciudad Victoria (la Calle 17 la bordea al oeste) | z ≈ 200…420 | OSM |

La vía OSM 909873374, rotulada «Terminal», es una **estación del Megabús**, no la terminal de buses.

## IDs GIS usados

- Terminal, edificio principal: `bld_osm_w458348885` (modelo Blender propio).
- Estación Megabús «Terminal»: `bld_osm_w909873374` (reutiliza `estacion-victoria.glb`, sin cambios).
- Antigua La 14: `bld_osm_w1569897599` (FacadeSpec histórico).
- Edificios vecinos y de Calle 17: lista completa con pisos y polígonos AMCO (`idconstruc`) en
  `src/domain/world/corredorTerminal.data.json`.

## Estado temporal representado

- **La 14.** Desde el 3 de febrero de 2022 el local de la Calle 17 # 19-230 está arrendado a Agromercados La
  Montaña ([El País](https://www.elpais.com.co/economia/la-montana-anuncia-la-apertura-de-otros-locales-de-la-14-que-tomo-en-alquiler.html),
  [Risaralda Hoy](https://risaraldahoy.com/con-la-llegada-de-agromercados-la-montana-se-reactiva-la-economia-de-los-pereiranos/)).
  La página de la cadena lo mostraba «Cerrado temporalmente»
  ([La Montaña](https://lamontana.co/sedes-la-montana-agromercado/)) y un agregador lo listaba abierto a mediados de 2026
  ([Tiendeo](https://www.tiendeo.com.co/Tiendas/pereira/calle/55750)). **El uso actual no está verificado**, por eso se
  dibuja como el antiguo almacén: volumen cerrado, sin letreros, vitrinas ni marca. Se identifica como «Antigua La 14»
  en la lista de lugares.
- **Terminal.** Sigue operando después del sismo del 10 de agosto de 2026
  ([Alerta](https://www.alerta.com.co/taxiviris/terremoto-agosto-reduce-pasajeros-terminal-pereira-risaralda-253233), nota de octubre de 2026); no se reportaron daños estructurales.

## Fotografías usadas solo como referencia de modelado

Tienen derechos reservados: **no se incluyen en el repositorio**.

- Vista aérea de la Terminal, 2023: [El Diario](https://www.eldiario.com.co/wp-content/uploads/2023/07/terminal-1-1068x601.jpeg).
- Interior de la Terminal, 2026: [Alerta](https://i.alerta.com.co/media/news-images/2026/10/20/150201/referencia-terminal-de-transportes-de-pereira-1200x675.jpg).

De la foto de 2023 se toman: dos alas largas de cubierta metálica blanca a dos aguas, paneles solares en parte de un ala,
franja verde en la fachada, un pequeño volumen verde de techo turquesa, un quiosco azul, cubiertas grises de plataforma y
busetas en el patio. No se encontraron fotografías con licencia abierta de la Terminal ni de La 14.

## Qué es dato, qué es estimado

| Elemento | Origen |
| --- | --- |
| Huellas de edificios | OSM |
| Número de pisos | AMCO `Construccion_2026` (`numero_pis`), capa FeatureServer/0 |
| Altura en metros | Derivada: 3,2 m la planta baja y 2,8 m cada piso adicional |
| Edificios sin dato de pisos | Estimados: 2 pisos si la huella es menor de 600 m²; si no, la altura del dataset |
| Colores, ventanas, toldos, cubiertas de casas | **Estimados** (no hay fotografías abiertas de esas fachadas) |
| Alturas, niveles de piso y detalles de la Terminal | **Estimados** a partir de la foto aérea y del terreno del modelo |
| Plataformas, columnas, quiosco, cebra y busetas | **Estimados**; no son un levantamiento |

## Limitaciones

- El terreno del modelo baja unos 8 m a lo largo de la huella de la Terminal; el edificio usa dos niveles de piso y un
  zócalo para no quedar flotando.
- La estación Megabús conserva su tamaño de biblioteca (más pequeña que la huella OSM) sobre una losa con columnas.
  La colisión sigue siendo la huella OSM completa, como antes.
- Las colisiones de los edificios usan la huella en planta; los aleros y toldos no colisionan.
