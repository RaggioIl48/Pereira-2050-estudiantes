Pereira 2050 · guía de implementación

Primer incremento

Construir una manzana piloto junto a la Plaza de Bolívar con secciones de calle continuas, tres arquetipos originales de fachada, un sol direccional, árboles agrupados y tres cámaras repetibles. Integrar después la colocación con vista previa, un cruce en T y una red dirigida con colas. La prioridad se basa en impacto visual y valor para una clase. El código del simulador y sus métricas de partida no estuvieron disponibles en este espacio.

Tarea para Codex

Resultado verificable

Esfuerzo relativo

P0 · Medir la escena actual

Identificar dependencias, unidad y CRS. Guardar cámaras y medir frame time, draw calls, triángulos y tamaño transferido. Auditar continuidad vial, profundidad de fachadas, variantes, luz y árboles.

Bajo

P0 · Sección y esquinas

Modelar andén, sardinel, calzada y paso peatonal. Conectar el relieve y los cruces sin huecos ni superposiciones visibles.

Bajo a medio

P0 · Kit de fachadas

Tres arquetipos y dos variantes por arquetipo. Alturas, anchos y cubiertas reproducibles por semilla. Exportar GLB y mantener procedencia.

Medio

P0 · Luz y paisaje

Sombras acotadas a cámara activa, paleta de materiales y copas instanciadas por sector. Probar a ras de calle y desde el aire.

Bajo a medio

P1 · Construcción

Vista previa, giro, validación y confirmación reversible. Conectar T y editar uso del suelo sin desincronizar saldo y grafo.

Medio

P1 · Movilidad

Dijkstra, una T semaforizada, dos rutas alternativas y mapa de demoras. Añadir cruce peatonal y bus al completar las pruebas de conservación.

Medio

P2 · Indicadores

Calcular y comparar escenarios con unidades, supuestos y línea base reproducible.

Medio

Arquitectura de render y datos

Modelo urbano. Metros, con Y arriba. Transformar coordenadas geográficas a un CRS métrico documentado, restar un origen local fijo y conservar conversión inversa. Parcelas, vías, zonas, vegetación y edificios con ID estable y versión de esquema.

Capas. Dominio TypeScript puro, comandos de edición, simulación, render R3F y paneles accesibles. Aplicar cambios por revisión. Mover agregación y rutas a Web Worker si las mediciones revelan contención. Transferir instantáneas compactas y renderizar interpolación con refs o instancias.

Terreno y vías. Dividir por sectores con límites y muestras compartidos. Generar perfiles sobre eje, reconciliar altura en esquinas y usar geometría de cruces propia. Unir andenes, topografía y huellas con cotas compatibles.

Edificios. GLB metálico/rugosidad. Color base y emisivo en sRGB, datos de normales y metal/rugosidad tratados como datos lineales. Empezar con materiales opacos y un atlas por familia. Usar malla para vanos profundos cercanos, textura normal para relieve fino y volumen simple a distancia.

Escalabilidad. Comenzar con sectores de 128 m como valor de prueba. Agrupar InstancedMesh por geometría, material, sector y nivel. Actualizar matrices y límites al editar. Identificar instancia mediante mapa de IDs. Probar como umbrales iniciales LOD cercano desde 100 px de alto proyectado, intermedio desde 30 px y lejano por debajo, con histéresis del 15 %. Evitar reconstruir grupos cada frame.

Iluminación. Sol direccional con sombras en una zona limitada, hemisférica suave y tono fijo en el A/B. Excluir elementos pequeños y lejanos de la lista de emisores de sombra. Mantener un ajuste de calidad para equipos escolares y comprobar WebGL2 en el navegador objetivo.

Compatibilidad antes de instalar

Herramienta

Versión o condición revisada

Verificación en Pereira

Three.js, R3F y TS

Three.js 0.160.x es la base indicada. R3F 8 corresponde a React 18 y R3F 9 a React 19.

Leer lockfile, verificar una sola copia de Three y alinear @types/three con r160. Compilar y renderizar un GLB con la combinación instalada.

InstancedMesh, LOD y GLTFLoader

APIs de Three. Revisar firmas contra el tag r160. GLTFLoader usa los decodificadores correspondientes cuando un GLB está comprimido.

Probar picking por instanceId, recálculo de límites y transición de nivel. Cargar primero un GLB sin compresión y luego un GLB con extensión declarada.

Blender

Blender 4.5 LTS documenta exportación glTF 2.0 y GLB. Es una herramienta de autoría externa al runtime.

Exportar cubo de 1 m y una fachada con PBR. Revisar escala, pivote, normales y conteo de vértices.

glTF Transform

CLI v4 como candidata externa. Documenta deduplicación, optimización, Meshopt y KTX2. El requisito Node de una versión exacta debe comprobarse en sus metadatos antes de instalarla.

Validar el GLB, fijar versión exacta y medir peso y decodificación. Activar Meshopt y KTX2 por separado con los loaders de r160 y publicar sus decodificadores si se usan.

three-mesh-bvh

El manifiesto publicado de 0.9.1 declara Three ≥0.159.0, compatible a nivel de peer con r160.

Probar solo raycasting estático de terreno antes de adoptar. Comparar latencia y casos límite contra Raycaster estándar.

Playwright

El manifiesto de @playwright/test 1.58.2 declara Node ≥18. La guía actual para su versión vigente enumera Node 22/24/26 mantenidos y Windows 11+ para Windows de escritorio.

Verificar SO y Node del equipo de CI, navegador de la misma versión, WebGL2 y tolerancia de captura. Usar ejecución con GPU real para rendimiento.

Grafos y generación

Graphology documenta rutas ponderadas. Dijkstra y un generador por semilla pueden implementarse en TS puro para el prototipo.

Evaluar la biblioteca al necesitar importación o análisis adicional. Verificar engines, licencia y costo del bundle antes de agregarla.

Three.js r160 · R3F · GLTFLoader · InstancedMesh · LOD · Blender 4.5 LTS · glTF Transform · BVH 0.9.1 · Playwright · Manifiesto Playwright 1.58.2 · Graphology

Indicadores educativos

Paradox describe cobertura de servicios, bienestar asociado a contaminación y vistas de redes eléctricas, tráfico y zonificación. En Pereira, cada capa debe mostrar unidad, ventana temporal, leyenda, fuente y cambio frente al escenario base. Permitir que un estudiante cambie una variable y explique el efecto y sus límites. Servicios y políticas · Contaminación y bienestar · Electricidad y agua · Zonificación

Indicador

Fórmula y datos

Presentación

Emisiones viales

Por contaminante, E [g] = Σ distancia [veh·km] × factor [g/veh·km] por clase. Registrar contaminante, flota y procedencia. El inventario EMEP/EEA orienta el método. Sin factores representativos locales, etiquetar como escenario ilustrativo.

g por tramo y periodo. Para ruido o suelo, mantener capas distintas si se incorporan fuentes propias. Una emisión no equivale a concentración ambiental.

Tráfico

Flujo [veh/h] = pasos × 3600 / segundos de ventana. Demora [s] = max(0, tiempo observado − tiempo libre). Saturación = flujo/capacidad del tramo.

Tres vistas separadas. Dato insuficiente cuando no hay muestra útil o capacidad.

Energía

Demanda [kWh/día] = Σ área construida [m²] × intensidad [kWh/m²/día]. Cobertura = min(1, energía entregable / demanda) por componente conectado.

Mostrar demanda, suministro y déficit, y contar demanda desconectada. Una demanda cero se marca sin consumo.

Uso del suelo

100 × área de lotes de uso u / área total de lotes clasificados en el sector. Excluir calzada del denominador y tratar uso mixto como clase propia.

Mapa por clase y distribución porcentual. Mostrar superficie sin clasificar aparte.

Servicios públicos

100 × población con acceso por red dentro del tiempo T / población total. Añadir capacidad y contar población desconectada en el total.

Vistas por servicio y tiempos de viaje. Probar T = 10 min como parámetro didáctico editable.

Zonas verdes

Área de verde público accesible [m²] / residentes, y cobertura de acceso peatonal por red. Medir la unión de polígonos verdes para evitar duplicados.

m²/habitante y % de residentes con acceso. Para población cero, mostrar sin residentes.

EMEP/EEA 2023 · Base de factores de emisión · ONU · definición de espacio público, ODS 11.7.1

Prueba de coherencia. Dos autos que recorren 2 km cada uno con factor didáctico 5 g/km producen 20 g. Si 120 de 150 residentes alcanzan el parque dentro de T, la cobertura es 80 %. Con 300 m² de parque y 150 residentes, hay 2 m² por habitante. Un lote desconectado puede elevar demanda energética y reducir cobertura sin aportar consumo entregado. Conservar parámetros, fuente, revisión y semilla en cada exportación.

Experimento de una manzana cerca de la Plaza de Bolívar

Elegir la primera manzana completa contigua a la plaza para la cual existan huellas, pendientes y referencias de fachadas suficientes. Registrar polígono, CRS, fecha, procedencia y permisos de reutilización. Fotografiar o esquematizar desde vías públicas cuando corresponda. Una vez fijado el polígono, conservar el mismo recorte para las variantes.

A es la escena base de Pereira. B1 incorpora calle y fachadas. B2 agrega luz y vegetación. B3 incorpora optimización por sectores y LOD. Mantener cámara, trayectoria, semilla, resolución, DPR y condición de luz iguales al comparar cada variante con la anterior, salvo el parámetro de luz que se ensaya en B2. Usar tres cámaras, una peatonal a 1,65 m, una oblicua y una aérea. Usar una manzana visualmente comparable en Cities: Skylines II, con versión, mapa, clima, hora y ajustes registrados, si la sesión está disponible. Usar el material oficial para el contraste cualitativo inicial. Los datos de rendimiento comparables corresponden a las variantes de Pereira en el mismo navegador y equipo.

Eje

Cambio verificable

Medición

Variedad

Tres arquetipos propios con variantes de frente, nivel y cubierta.

Conteo de arquetipos y porcentaje de frentes adyacentes con modelo idéntico. Revisar silueta aérea.

Materiales

Paleta local de mampostería, concreto, vidrio y asfalto con PBR.

Revisar lecturas bajo dos direcciones de luz y registrar costuras y texturas estiradas.

Iluminación

Una sombra solar coherente en edificios, árboles y andenes.

Registrar defectos de contacto, recorte y parpadeo en los tres encuadres.

Vegetación

Ubicar árboles y jardineras con separación de rampas y accesos.

Registrar porcentaje de copa en planta y número de obstrucciones a andén y cruces.

Calle

Completar bordes, pasos, rampas y mobiliario seleccionado.

Contar huecos y revisar conectividad peatonal en cada esquina.

Rendimiento

Instanciación, mallas por sector y LOD.

Tres recorridos idénticos de 30 s después de 10 s de calentamiento. Reportar mediana y p95 en ms, llamadas de dibujo, triángulos y MB transferidos.

Criterio piloto. Cero discontinuidades de andén en las esquinas elegidas y p95 ≤33,3 ms en el equipo escolar de referencia a 1080p y DPR 1 como objetivo inicial de prueba. Si la base ya supera el presupuesto, medir cuánto recupera B3 y registrar los compromisos visuales. Capturar vistas con Playwright en un entorno fijo. Medir el rendimiento con navegador con GPU y build de producción. Documentar el resultado y obtener una línea base antes de extrapolar a toda la ciudad.