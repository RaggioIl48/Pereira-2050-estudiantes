# Catedral de Pereira

El GLB es un exterior estilizado y original, construido en Blender 5.2.2 a partir del experimento Unity (`experiments/unity-catedral-urp/pipeline/cathedral.py`): tres portales en arco con hojas de madera, pilastras, entablamentos, rosetón, relojes, torre-campanario con cúpula y linterna, torreones en las esquinas, nave con contrafuertes, claristorio y ábside. Las proporciones son aproximadas. Las fotos de SajoR se consultaron como referencia visual; el GLB no incorpora esas fotografías.

- [Fachada desde la plaza, SajoR, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Catedral_de_Pereira_-_Fachada_1.jpg)
- [Vista oblicua, SajoR, CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:Catedral_de_Pereira_-_Fachada_2.jpg)
- [Huella de OpenStreetMap, ODbL](https://www.openstreetmap.org/way/384169521)

Ejecuta desde la raíz para regenerar el recurso autocontenido.

~~~powershell
blender --background --factory-startup --python-exit-code 1 --python art/plaza-bolivar/build_cathedral_unity_port.py
~~~

| Recurso | Valor |
|---|---|
| Identificador | bld_osm_w384169521 (en `extras.buildingId`) |
| Ruta | public/models/plaza-bolivar/cathedral.glb |
| Geometría | 17.058 triángulos, 12 materiales |
| Materiales | Nombres `Tipo_RRGGBB` sin imágenes; la escena los sustituye por las superficies PBR de `src/scene/materials/surfaceMaterials.ts` (texturas CC0 de `public/textures`) |
| Tamaño métrico | 29,8 m de frente × 41,7 m hasta la cruz × 86,5 m de fondo |
| Orientación | Frente hacia +Z en glTF; 82,4° de ajuste local en el simulador |
| Procedencia | Geometría original del proyecto, proporciones aproximadas; la altura de la torre es una estimación, no un dato |
| Tamaño del archivo | 1.187.020 bytes |

La escena toma la posición, el giro, la anchura, el fondo y la altura del edificio editable (`src/scene/geometry/cathedralModel.ts`). Con los datos por defecto el modelo conserva su tamaño; al editar, escala en proporción. Como la huella OSM incluye el anexo parroquial al sur, el cuerpo de la iglesia se desplaza respecto al centro de la huella para que la fachada quede sobre la Calle 20. Cuando la descarga local falla, la escena conserva la geometría procedural existente.

`build_cathedral.py` conserva el exterior anterior (5.164 triángulos) por si hace falta regenerarlo.
