# PLAZA-1 · Monumento a Bolívar en Blender

Claude Code, 19/11/2026. Rama `claude/unity-visual-port`. Tarjeta en [`handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md`](../../../../../handoffs/2026-11-19-PLAZA-SALTO-tarjetas.md).

## Qué es

Una **interpretación estilizada** del monumento conocido como Bolívar Desnudo (Rodrigo Arenas Betancourt, 1963), hecha para orientarse en la maqueta. No es una réplica de la obra.

| Antes | Ahora |
|---|---|
| Geometría procedural de cajas y esferas (`landmarkGeometry.ts:61`), verde liso, con una cuña de concreto inclinada y 14 m de alto | GLB de Blender con bronce oscuro (`Bronze_`), tallo acanalado que se abre en láminas como conchas, caballo en salto y jinete tendido con una llama; plataforma de piedra (`Stone_`) con placas; 8,6 m de alto |

La geometría procedural queda como respaldo: se ve mientras carga el GLB o si falla (guía visual §8.5).

## Referencias

Solo consultadas, no guardadas en el repositorio.

| Vista | Archivo | Autor | Licencia | Qué se tomó |
|---|---|---|---|---|
| Lateral | [Bolivar Desnudo.jpg](https://commons.wikimedia.org/wiki/File:Bolivar_Desnudo.jpg) | Baiji (2001) | CC BY-SA 4.0 | Composición: plataforma baja, tallo, láminas que se abren hacia atrás, caballo saltando hacia delante y jinete tendido con el brazo extendido |
| Desde el eje | [Niños corriendo con bolivar.jpg](https://commons.wikimedia.org/wiki/File:Ni%C3%B1os_corriendo_con_bolivar.jpg) | Nikotz1 (2012) | CC BY-SA 3.0 | Profundidad: el conjunto es angosto; las láminas se abren a los lados |
| Tres cuartos | [Bolivar desnudo.jpg](https://commons.wikimedia.org/wiki/File:Bolivar_desnudo.jpg) | Fabio.morales | CC BY-SA 4.0 | Estrías finas de las láminas, ola trasera, cola en punta, color del bronce y de la piedra |

## Medidas (todas de clase E: estimadas con las personas de las fotos como escala)

| Medida | Valor | Cómo |
|---|---|---|
| Altura total | 8,6 m | Personas de 1,7 m sentadas en el borde de la plataforma, foto lateral |
| Plataforma | 9,6 × 4,8 × 1,2 m | Huella de `BOLIVAR_MONUMENT_SPEC`, sin cambios; altura por las personas sentadas |
| Caballo | unas 2,2 veces el tamaño natural | Cuerpo de unos 3,4 m |

## Modelo

`art/plaza-bolivar/build_bolivar_monument.py` (Blender 5.2.2, en modo batch). El script es la fuente; el GLB se compila.

- Plataforma con el `Builder` del pipeline (UV en metros), hundida 0,3 m bajo el suelo.
- Tallo y cuatro láminas: superficies paramétricas con estrías radiales y espesor (Solidify).
- Caballo, jinete y llama: esqueletos con el modificador Skin y una subdivisión, para formas lisas como de bronce fundido.
- Ejes: +X local es la dirección del salto, como el monumento procedural; el origen es el centro de la huella.

Salida del script (`BOLIVAR`): 16.252 triángulos (plataforma 40, tallo 384, láminas 11.172, caballo 2.478, jinete 1.158, llama 1.020); cuatro materiales (`Stone_67645e`, `Stone_bcb8ae`, `Bronze_3d372b`, `Bronze_4b4333`); 367.164 bytes; 9,6 × 8,61 × 4,88 m.

Vistas del modelo en Blender (Workbench): [`blender-lado.png`](blender-lado.png), [`blender-tres-cuartos.png`](blender-tres-cuartos.png) y [`blender-frente.png`](blender-frente.png).

## En la escena

### El monumento es un edificio editable

Autorizado por el coordinador el 19/11/2026 («Sí, que se mueva»). El monumento deja de ser una malla fija y pasa a ser un edificio del proyecto (id `bolivar-pedestal`, etiqueta «Bolívar Desnudo», huella de 9,6 × 4,8 m, 8,6 m de alto, 173°) que se dibuja con el GLB:

- **Mover y girar:** en modo Editar se arrastra, gira con `R` o con el inspector, y se deshace. El modelo sigue al edificio y conserva su tamaño propio; cambiar el ancho estira su largo y cambiar el fondo su grosor (`swapFootprintAxes` en `LandmarkModelSpec`, `src/domain/world/zones.ts`).
- **Recorrido a pie:** su huella bloquea al caminante donde esté. Se quitó el obstáculo fijo del centro de la plaza (`ViewControls.tsx`).
- **Guardados:** `ensureBolivarMonument` (`src/domain/world/places.ts`) lo añade al cargar o importar un proyecto que tenga la plaza y no lo tenga, así los guardados anteriores lo reciben sin cambiar el esquema. Si ya está, esté donde esté, no se toca.
- **No se puede demoler** (`deleteBuilding` lo ignora): reaparecería en cada carga. Se mueve, no se borra. Si el coordinador prefiere poder borrarlo, hace falta un marcador persistido en el proyecto, que sí cambia el esquema (🔒).
- **Respaldo (guía §8.5):** mientras carga el GLB, o si falla, se ve la escultura procedural en la misma posición y giro. Nunca recibe el kit de fachadas ni la extrusión (`zoneDetailLevel`, `BuildingsLayer`).
- **Límite conocido:** los árboles, bancas y personas de la plaza se siguen colocando respecto al centro original; si el monumento se mueve lejos, pueden quedar cerca de él.

Código: `BolivarMonument` en `src/scene/RoadsLayer.tsx` (reutiliza `ModelBuilding`, el mismo componente de la Catedral y de los modelos importados), `landmarkPlacement` en `src/scene/geometry/cathedralModel.ts`, `BOLIVAR_MODEL` en `zones.ts`. `BOLIVAR_MONUMENT_SPEC.height` pasa de 14 a 8,6 m.

Capturas desde las cámaras de UNITY-PORT-1 (`scripts/evidence/cameras/plaza-bolivar.json`), Radeon 760M, 1280 × 720 con DPR 1,5: `captura-antes-*.png` (monumento procedural) y `captura-despues-*.png` (GLB).

- **06, altura de los ojos:** el caballo verde de cajas y la cuña gris dan paso al bronce con láminas acanaladas sobre la plataforma de piedra con placa.
- **07, oblicua:** el monumento se distingue en el centro de la plaza.
- El primer tono de bronce (`Bronze_4b4333`) se veía casi negro, porque el metal solo refleja el entorno y la luz ambiental de la escena está a un cuarto. Se aclaró a `Bronze_8a7556` y `Bronze_6e6046`.

## Rendimiento

Vista oblicua `07`, Radeon 760M. Coste del modelo: **+12 llamadas de dibujo** (934 → 946) y **+56.224 triángulos por cuadro** (8.713.856 → 8.770.080; el modelo también se dibuja en el pase de sombras), dentro del presupuesto del paquete (+40 y +250.000).

El A/B alternado quedó **incompleto**: la máquina se quedó sin procesos (`fork: Resource temporarily unavailable`) mientras Codex corría sus pruebas en paralelo. Solo hay `ab-antes-r3` (p95 18,4 ms) y `ab-despues-r2` (p95 99,2 ms, ronda con la máquina saturada). No permiten afirmar nada sobre tiempos; el A/B se repite con la máquina libre.

## Pruebas

- `tests/unit/domain/bolivarMonument.test.ts` (11): se añade una sola vez y centrado en la plaza; respeta un monumento ya movido; no toca proyectos sin plaza; llega a guardados e importaciones anteriores; tamaño propio por defecto y escalado con ancho, fondo y alto; convención de la Catedral intacta; no se puede demoler; no recibe fachadas; presupuesto del GLB sin imágenes y con materiales de biblioteca. Vista fallar (10 en rojo): ni la función ni el hito existían.
- `tests/e2e/plaza-monument.spec.ts`: en Vista se selecciona y el inspector no deja editar ni arrastrar; en Editar se arrastra, gira, deshace y no se demuele; la nueva posición sobrevive a un guardado y recarga.
- La geometría procedural (respaldo) sigue probada en `tests/unit/scene/plazaBolivar.test.ts`.
- Suite 393/393, typecheck y lint.
