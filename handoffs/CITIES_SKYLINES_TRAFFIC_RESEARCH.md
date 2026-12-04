Cities: Skylines II · movilidad

Comportamientos documentados

Sistema

Evidencia pública

Qué mostrar en Pereira 2050

Red vial e intersecciones

El diario vial describe construcción y actualización de vías, rotondas y controles de intersección.

Mapa de sentidos, capacidad, giros habilitados y fase activa.

Vehículos y rutas

El diario de tráfico describe costo basado en tiempo, comodidad, dinero y comportamiento, y explica que las condiciones de viaje afectan decisiones.

Mostrar las rutas candidatas y explicar sus tiempos y penalizaciones.

Congestión

Los diarios documentan visualización de tráfico y una vista de rutas por segmento.

Distinguir flujo, velocidad y cola. Dibujar el origen del cuello de botella por dirección.

Transporte público

El diario explica rutas, paradas y modos como buses, tranvía, metro y tren.

Una línea de bus con paradas, frecuencia, capacidad, tiempo de espera y viajes completados.

Peatones

Se documentan desplazamientos peatonales y caminos.

Grafo de andenes y cruces. Desplazamiento a pie hacia escuela, parque o parada con accesos conectados.

Herramientas viales · Traffic AI · Traffic Routes · Transporte público y carga

El estado de la sesión directa figura en el registro de evidencia. Los parámetros siguientes pertenecen a un modelo original educativo.

Arquitectura TypeScript

Módulo

Datos y responsabilidades

RoadGraph

Nodos, tramos dirigidos, adyacencia por modo y movimientos de giro. Revisión monotónica por edición, persistencia y validación de conectividad.

RoadNode

ID, posición métrica, tipo de cruce, conexiones de andén y cotas. Cada movimiento referencia tramo de entrada y salida.

RoadSegment

ID, extremos, polilínea, longitud en m, velocidad libre en m/s, modos, carriles, capacidad en veh/h y capacidad de almacenamiento en veh.

IntersectionController

Matriz de conflictos y fases. Verde, amarillo y todo rojo con duración configurada. Concede movimientos compatibles con capacidad aguas abajo y modela cruces peatonales.

TrafficAgent

ID, modo, origen y destino, ruta, tramo, progreso, estado de cola y tiempos. Incluir bus y pasajeros como estados diferenciados.

RoutePlanner

Dijkstra ponderado con costos no negativos. Estado nodo + tramo de entrada cuando importen los giros. Caché por revisión, modo, origen, destino y época de costos.

TrafficSimulation

Reloj fijo, generación de viajes por semilla, colas, fases, recorridos y agregación. Worker dedicado cuando el perfil lo justifique. Publica instantáneas para interpolación y overlays.

Modelo mínimo reproducible

Rutas. Costo por tramo en segundos = longitud / velocidad libre + demora estimada del tramo + espera del movimiento de giro. Inicializar demoras en cero y actualizar con una media suavizada de ventanas terminadas. Evitar contar la cola dos veces al separar la espera del giro y el tiempo dentro del tramo. Mantener pesos fijos durante cada búsqueda. Un destino inaccesible produce un resultado explícito.

Colas. Tick inicial de 0,25 s como valor de diseño. El vehículo entra a la cola de salida una vez cumplido su tiempo libre de recorrido. Liberar en orden de llegada por carril o cola de giro, acumulando créditos fraccionarios de servicio a razón de capacidad veh/h ÷ 3600 por segundo de verde, con límite de un intervalo de servicio o un vehículo según configuración. Permitir salidas solo con movimiento habilitado y cupo aguas abajo. Aplicar cambios de forma determinista por tick y conservar vehículos esperando ingreso fuera de la red. Medir saturación y colas por aproximación.

Cambios de red. Conservar agentes en tramos que siguen vigentes. Para un tramo retirado, usar un nodo de reubicación definido por el comando o registrar el viaje como interrumpido. Replanificar desde el siguiente nodo en revisiones nuevas o con demoras sostenidas, con intervalo mínimo para limitar oscilaciones.

Bus. Ruta fija, salida cada H minutos, cola de pasajeros por parada, aforo y tiempo de ascenso y descenso. Comparar espera observada y ocupación. En viajes multimodales incluir caminata de acceso y egreso.

Peatones. Andenes y cruces propios con impedancias de tiempo, pendiente y espera. Arrancar con velocidades fijas por escenario. Conservar continuidad donde existan pasos.

Escala. Mantener colas y contadores con estructuras compactas. Renderizar vehículos próximos mediante InstancedMesh con posiciones interpoladas. En zonas distantes mostrar flujos agregados. Cambiar el nivel de detalle gráfico sin cambiar las reglas de la simulación.

SUMO · rutas y replanificación · SUMO · señales y fases · SUMO · conceptos y modelos · Graphology · caminos mínimos ponderados

Escenario de clase y pruebas

Preparar dos rutas entre un barrio y una escuela. Una es corta y tiene un cruce semaforizado. La otra es más larga y fluida. Fijar demanda, semilla, horizonte y calentamiento, por ejemplo 5 minutos de calentamiento y 20 de medición. Ejecutar base, cambio de fase y una línea de bus. Si el bus cambia la demanda de autos, declarar la regla de cambio modal.

Medición

Cálculo y criterio

Conservación

Solicitados = completados + en red + esperando ingreso + interrumpidos + sin ruta. Cada viaje pertenece a una sola categoría final.

Cruce

Ningún par de movimientos conflictivos obtiene verde simultáneo. Un tramo lleno no admite más agentes.

Resultado

Tiempo mediano y p95 de viajes completados, tasa de finalización, cola máxima y segundos de espera. Reportar todos para mostrar si quedan viajes pendientes.

Comparación

Repetir con la misma semilla. Una ruta clausurada se evita en viajes nuevos, y una demora que supera la diferencia de tiempo libre puede cambiar la ruta elegida.

Escalabilidad

Medir ticks/s, p95 del tick, costo del render y cantidad de agentes. Probar con una cuadrícula creciente y un tramo desconectado.

El primer incremento es la red dirigida con una T, dos alternativas de ruta, cola y overlay. Luego incorporar semáforo con cruce peatonal y, después, una línea de bus.