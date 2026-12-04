Cities: Skylines II · sistemas de construcción

Base de evidencia. El diario vial describe modos recto, curvo, continuo, cuadrícula y reemplazo, ajuste, vías paralelas, rotondas y modificaciones. El diario de zonas distingue los edificios que crecen sobre suelo zonificado y los edificios emblemáticos que se colocan una vez desbloqueados. Las reglas de la tabla son especificaciones originales de Pereira 2050. La interacción local queda registrada en REA_EVIDENCE_AND_LIMITATIONS.md. Diario vial · Zonas y edificios emblemáticos

Especificaciones funcionales

Mecanismo

Contrato funcional para Pereira 2050

React Three Fiber y TypeScript

1. Selección de edificios

Elegir tipo en catálogo y mostrar costo, uso, huella y motivo de bloqueo. Al cambiar de herramienta se cancela el borrador.

Catálogo por ID con metadatos y referencia GLB. Panel React y estado de herramienta tipado.

2. Vista previa

El fantasma sigue el punto de terreno y muestra huella, entrada y estado válido o inválido. Sale del lienzo o se pulsa Esc y desaparece.

Raycaster sobre terreno seleccionable. Malla fantasma en capa excluida del picking, sin escritura de profundidad si procede.

3. Colocación

Confirmar con clic y un acceso equivalente por teclado. Anclar al lote con pivote a nivel del suelo. Edificios alineados a la calle cuando se activa el ajuste.

Altura muestreada en huella y giro derivado de la tangente vial. Transformación y validación compartidas por vista previa y confirmación.

4. Validación espacial

Validar límites, huella, pendientes, retranqueo, acceso, ocupación, presupuesto y bloqueos. Permitir bordes tangentes bajo tolerancia explícita.

Índice espacial 2D para candidatos y polígonos para prueba exacta. Pendiente en vértices y muestras interiores. Mensaje priorizado y códigos estables.

5. Rotación

R gira 15° en modo libre. En modo de ajuste alternar alineación a los frentes elegibles. Recalcular huella, entrada y costo visible.

Giro normalizado en radianes y política de ajuste explícita. Mantener posición y orientación en el borrador.

6. Construcción y modificación vial

Dos puntos crean una calle recta. Mostrar longitud y costo. Reemplazar sección conservando el eje y revisar ocupación, parcela y capacidad. Curvas y perfiles multinivel en iteración posterior.

Polilínea georreferenciada localmente, sección transversal paramétrica y mallas regeneradas solo en los sectores afectados.

7. Intersecciones

Ajustar a nodo o tramo cercano. Si dos ejes se cruzan al mismo nivel, dividir ambos tramos y crear nodo común. Si hay desnivel, conservar conexiones independientes.

Resolver cruces con tolerancia y cota. Crear nodos, sentidos y giros en una transacción. Prohibir segmentos degenerados y duplicados.

8. Zonificación

Pintar residencial, comercio, mixto o verde en lotes con frente. Previsualizar elegibles y explicar por qué un lote queda fuera. Separar asignación de uso y generación del edificio.

Polígonos de lote y atributo de uso. Vista por color y patrón. Generación reproducible por semilla al avanzar el reloj.

9. Demolición

Resaltar objetivo y dependencias. Si se pierde acceso, indicar lotes afectados y pedir confirmación dentro del simulador. Revertir con deshacer.

Identificar por ID, calcular impacto y aplicar comando reversible con red, lotes, presupuesto y estado de servicio.

10. Costos y restricciones

Cotizar en créditos educativos, por ejemplo base + longitud × tarifa + recargo por pendiente + retiro de obstáculos. Mostrar desglose y total antes de confirmar.

Evaluador puro con valores enteros en créditos. Revalidar revisión y presupuesto al aplicar. Mantener saldo y mutación en una sola operación.

11. Retroalimentación

Mostrar contorno válido, símbolo de bloqueo y motivo textual. Conservar el resultado del clic y recuperar borrador cuando el rechazo es corregible.

DOM accesible para mensajes y costo. Capa 3D para guías, distancias y huellas. Distinguir válido e inválido con icono y patrón además de color.

12. Interacción

Navegar, inspeccionar, construir o cancelar con estado claro. El arrastre de cámara no ejecuta construcción. Dar alternativa táctil a Esc, R y clic.

Máquina de estados con puntero capturado en arrastre y umbral de desplazamiento. Controlar foco cuando el panel está abierto.

Transacción y consistencia

Borrador → cotización y validación → vista previa → confirmación → revalidación contra revisión vigente → cambio atómico → actualización de mallas y simulación. Si cambió el mundo desde la cotización, volver a mostrar el costo y los motivos. Si falla el comando, dejar intactos grafo y saldo. Para deshacer y rehacer, conservar valores anteriores, IDs y cambios en todas las entidades vinculadas.

Separar entidades de dominio de mallas y eventos del lienzo. Serializar un esquema con versión, CRS, unidad y semilla. Los mapas existentes requieren migración o adaptador según sus datos. La detección de interacción puede usar BVH para terreno. El índice de parcelas se mantiene en coordenadas del modelo.

Orden y aceptación

Seleccionar, previsualizar, girar, validar y colocar un equipamiento en un lote inclinado. Probar límite exacto, pendiente excesiva, huella que invade otra y saldo insuficiente.

Crear una calle recta, unir una T y dividir un tramo. Una unión agrega un solo nodo, preserva sentidos y costo, y deja el grafo navegable. Un cruce elevado permanece desconectado.

Pintar un uso, regenerar el lote al avanzar el reloj y deshacer. Demoler una vía con acceso dependiente debe listar el impacto y reconstruirlo al deshacer.

Añadir reemplazo de sección, curvas y herramientas de modificación después de que saldo, IDs, conectividad y guardado pasen pruebas de ida y vuelta.

Prueba manual de referencia. En partida nueva y pausada, seleccionar un objeto desbloqueado, probar giro y conflicto sin confirmar, trazar una vía en T, pintar dos celdas y previsualizar una demolición. Registrar texto exacto de los avisos, presupuesto antes y después y tipo de ajuste activo. Los modos publicados son guía para localizar los controles, y sus atajos y restricciones locales requieren observación.