Cities: Skylines II · análisis visual

Aplicación en Pereira 2050: diseñar cada manzana para que se lea desde arriba y mantenga escala humana al acercarse. Concentrar el detalle en fachadas bajas, bordes de la calle, cruces y árboles. Preparar siluetas y cubiertas variadas para la vista aérea.

A. Observación directa

Ver el registro de sesión en REA_EVIDENCE_AND_LIMITATIONS.md. Las imágenes promocionales son observación de un medio publicado, con cámaras, opciones y versión que pueden diferir de la instalación. No se usaron para deducir geometría, shaders o rendimiento.

Referencia visual pública

Observación acotada

Diario de zonas, capturas de edificios emblemáticos residenciales y comerciales

En un grupo se distinguen viviendas bajas con cubiertas marcadas y bloques altos con balcones o bandas repetidas. En el grupo comercial resaltan perfiles y alturas diferenciados. La variación legible cambia del ritmo de fachada al perfil del volumen según encuadre.

Diario de cámara, capturas de foto y cámara cinematográfica

Los elementos de primer plano se leen por sus bordes, sombra y contraste. En vistas amplias destacan continuidad vial, alturas, cubierta y masas de vegetación. Los parámetros del modo foto pueden influir en el resultado.

Diario de entorno, figuras de vegetación y paisaje

Los grupos vegetales tienen variaciones en altura, silueta y densidad aparente. Una imagen fija no da una serie de distancias para comprobar transiciones.

Diario de tráfico, figura de la vista de información

La red cambia de color para ubicar problemas sin perder la geometría de las calles. Sirve de referencia para una capa que se pueda activar y desactivar.

Edificios emblemáticos · Modo foto y cámara · Vegetación y entorno · Visualización de tráfico

B. Técnicas y comportamientos documentados

Aspecto

Qué respalda la fuente

Transferencia original

Variedad y densidad

Las zonas y edificios emblemáticos distinguen usos y densidades. Los temas afectan edificios zonificados y elementos viales.

Parametrizar frente, altura, retiro, cubierta, ritmo de ventanas y uso de primer piso. Mantener variantes reproducibles por lote.

Modelos, materiales y distancia

El editor acepta mallas y texturas de autoría propia. El diario describe requisitos y flujo de creación del contenido del editor. Las reglas de autoría no prueban los umbrales ni el render de cada edificio del juego.

GLB con PBR metálico/rugosidad. Usar niveles de detalle por tamaño proyectado con histéresis.

Sol y terreno

Los climas afectan duración del día, luz y meteorología. Iceflake documenta mejoras visuales en entorno, terreno e iluminación.

Usar sol direccional y luz ambiental suave, dos condiciones para la prueba y relieve continuo bajo calzada y lotes.

Vegetación

Un diario describe mejoras en el aspecto de conjuntos de árboles y reutilización de texturas entre edades en árboles nuevos del alcance anunciado.

Variar altura, copa y tono con semilla. Agrupar instancias por sector y variante. Espaciar árboles según cruces, accesos y ancho de andén.

Calles y mobiliario

Los diarios describen trazado paralelo, modos de construcción, modificaciones de vía, marcas y elementos de calle según tema.

Derivar bordillos, rampas, pasos y marcas de una sección transversal única. Colocar postes y bancas según reglas de borde.

Zonas y edificios emblemáticos · Assets propios · Clima · Entorno y árboles · Balance de desarrollo · Herramientas viales

C. Hipótesis que requieren prueba

Hipótesis acerca de lo visible

Cómo investigar sin inspección interna

Límite

Marcos, vanos y balcones parecen ganar profundidad con luz rasante.

Cambiar ángulo y hora en la misma fachada. Buscar silueta, oclusión y paralaje.

Una sola toma no distingue malla, textura normal, material ni iluminación horneada.

El detalle aparente disminuye al alejar la cámara.

Acercar y alejar despacio con cámara y resolución registradas. Registrar el tamaño en pantalla cuando cambian siluetas o mobiliario.

Una transición visible no identifica umbrales internos, técnica de streaming ni textura usada.

La luz y las sombras hacen más legible la separación entre árboles, vehículos y bordillos.

Comparar dos horas o ajustes gráficos con la misma cámara y clima estable.

El aspecto no determina filtrado, cascadas, oclusión ambiental ni implementación del shader.

Un conjunto de frentes de aspecto parecido podría estar construido con módulos.

Contar coincidencias de vanos, cornisas y cubiertas en una muestra de manzanas.

La repetición visual no prueba instanciación ni el método de autoría.

Qué construir primero

Calle continua. Definir carril, andén, sardinel, paso peatonal y rampas con secciones y reglas de esquina. Corregir empalmes con la pendiente antes de decorar.

Fachadas creíbles. Prototipar tres arquetipos propios de frente central pereirano a partir de observación local. Incluir zócalo, primer piso comercial, modulación vertical y cubierta. Usar profundidad real en marcos y balcones cercanos y material normal para relieve fino. Evaluar ventanas opacas con reflejo moderado para reducir transparencias.

Sombras y árboles. Acotar la cámara de sombra al área activa y revisar acne, separación aparente y recorte en esquinas. Combinar copas originales con suelo visible, sombra y altura coherente.

Escala de ciudad. Mantener cubierta y volumen principal a distancia. Quitar cornisas, marcos y mobiliario fino cuando dejan de aportar en pantalla. Agrupar por sector, geometría y material. Medir antes de sumar posprocesado.

Las brechas de Pereira 2050 quedan como preguntas de auditoría hasta disponer de su escena y repositorio. Revisar si existen secciones viales continuas, escala de fachadas, variantes por lote, iluminación coherente y métricas de LOD. El protocolo A/B está en la guía de impleme