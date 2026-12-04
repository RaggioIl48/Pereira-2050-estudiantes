# Especificación 01 — Maqueta editable de Plaza de Bolívar, Pereira

## Objetivo
Construir una aplicación local con una maqueta 3D conceptual de la Plaza de Bolívar de Pereira y unas pocas manzanas circundantes. La prioridad es demostrar un editor urbano funcional, no una reproducción cartográfica exacta.

## Alcance inicial
La escena debe representar de forma estilizada:
- una plaza central reconocible como espacio urbano;
- una red pequeña de calles y cruces;
- manzanas simples;
- edificios de volúmenes básicos;
- espacio suficiente para editar y probar objetos.

No inventar coordenadas, nombres de vías ni dimensiones reales. No presentar la maqueta como fiel al trazado real. El usuario podrá definir después referencias visuales y datos geográficos.

## Navegación
- Cámara 3D con órbita, zoom y desplazamiento.
- Herramientas de selección.
- Panel de propiedades del objeto seleccionado.
- Indicador visual de selección.

## Edificios
- Crear edificio paramétrico.
- Seleccionar y mover sobre el plano horizontal.
- Rotar sobre eje vertical.
- Cambiar anchura, profundidad y altura.
- Duplicar y eliminar.
- Editar tipo o etiqueta opcional.
- Mantener identidad estable y propiedades en el modelo de datos.

## Carreteras
- Crear un tramo con al menos dos nodos.
- Seleccionar el tramo.
- Mover nodos y cambiar dirección/forma.
- Añadir y eliminar nodos intermedios.
- Modificar anchura.
- Eliminar el tramo.
- Regenerar su representación visual desde los datos.
- Definir cómo se conectan tramos en intersecciones sin fusionar accidentalmente sus identidades.

## Persistencia
- Exportar e importar el proyecto como JSON versionado.
- Guardar y recuperar todos los edificios, carreteras, nodos y propiedades.
- Validar archivos importados y mostrar errores comprensibles.
- La escena debe reconstruirse desde el modelo de datos.

## Fuera de alcance
- Simulación de tráfico, terremotos, emergencias o robots.
- Precisión topográfica o geográfica.
- Importación automática de datos reales.
- Edición multiusuario.
- Cuentas, backend remoto o nube.
- Modelos arquitectónicos de alto detalle.

## Criterios de aceptación del MVP completo
1. Se puede navegar por la escena 3D.
2. Se pueden crear al menos tres edificios distintos.
3. Se puede seleccionar, mover, rotar, redimensionar, duplicar y eliminar edificios.
4. Se puede crear una carretera con dos o más nodos.
5. Se puede mover un nodo y observar el cambio de dirección del tramo.
6. Se pueden añadir y eliminar nodos intermedios.
7. Se puede cambiar la anchura de una carretera.
8. Se puede eliminar una carretera.
9. Se puede exportar el proyecto, reiniciar la aplicación e importarlo sin pérdida de propiedades.
10. No hay errores críticos en consola durante el flujo principal.
11. Hay instrucciones breves de uso.

## Implementación por entregas
No desarrollar todos los criterios en una sola tarea. Dividir en incrementos verticales:
A. Escena navegable y edificio paramétrico seleccionable/transformable.
B. Gestión de edificios: crear, duplicar, eliminar y editar propiedades.
C. Carreteras por nodos: crear, seleccionar, mover, añadir y eliminar nodos.
D. Persistencia JSON: exportar, importar y validar.
E. Pulido de la maqueta y usabilidad.

## Decisiones técnicas que debe proponer Opus
- Arquitectura de componentes y módulos.
- Modelo de datos versionado.
- Estrategia de selección y transformación.
- Representación de carreteras por nodos.
- Gestión de intersecciones y geometría.
- Estrategia de persistencia y validación.
- Pruebas unitarias, integración y verificación manual.
