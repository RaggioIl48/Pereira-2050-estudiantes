# Pereira 3D · Próximas tareas por zona

Empezar por las calles bajo el viaducto y continuar en Ciudad Victoria. La revisión de cotas se hace calle por calle, con perfiles que permitan distinguir una pendiente real de un salto de la cuadrícula del modelo. El trabajo gráfico parte de las mejoras que ya están en la aplicación.

| Orden y zona | Codex · terreno, calles y continuidad | Antigravity · fidelidad visual y verificación |
|---|---|---|
| 1. Viaducto y valle del Otún | Medir las calles bajas de ambas riberas, los cruces a distinto nivel y las rampas. Corregir crestas y caídas cortas que atraviesan la calzada. Probar continuidad peatonal y conservar la separación entre puente, calles y cauce. | Comparar en fotografías las laderas, muros y construcciones bajas. Proponer vegetación ribereña y muros solo donde haya referencia. Capturar el recorrido a pie desde ambas riberas y bajo el tablero. |
| 2. Éxito y Ciudad Victoria | Levantar el perfil de Calle 17, los accesos a la plaza, las aceras y los cruces entre Éxito, el centro comercial y Lucy Tejada. Revisar escaleras y rampas por separado. | Refinar los GLB existentes. Éxito: retranqueos, accesos y proporción de vanos. Centro comercial: entrada, marquesina, paños de vidrio y volumen posterior. Plaza: transiciones del pavimento y mobiliario observado. |
| 3. Plaza de Bolívar y centro | Revisar las uniones entre plaza, andenes y calzadas y caminar por las cuatro esquinas. Comprobar que el ajuste del centro conserva las cotas de acceso a Catedral. | Comparar zócalos, portadas, marquesinas y ritmo de ventanas de los cuatro frentes. Elegir los desaciertos más visibles a nivel de calle y corregirlos con el kit existente. |
| 4. Circunvalar y Pinares | Perfilar el eje de Circunvalar y las entradas laterales de Pinares. Revisar cambios de rasante, cruces y rampas de acceso antes de ajustar el terreno. | Modelar un tramo reconocible con terrazas, retiros, comercio y arbolado respaldados por fotos. Tomar una vista a pie y otra desde el carril. |
| 5. Álamos, Providencia y La Lorena | Revisar discontinuidades en calles de ladera y bordes de parques. Priorizar sectores donde el pavimento desaparece bajo el terreno o cambia de pendiente en pocos metros. | Refinar fachadas residenciales, muros y vegetación de un tramo por barrio. Reutilizar materiales y niveles de detalle de la guía. |
| 6. Alfonso López, Cuba y conexión Pereira–Marsella | Muestrear vías que conectan con el centro y corredores comerciales. Dar prioridad al salto de la vía Pereira–Marsella identificado por el [barrido](../docs/evidence/G1/PERFILES-VIALES/README.md). | Preparar una muestra de fachadas comerciales y residenciales por barrio con referencias de altura, cubierta y tratamiento de planta baja. |
| 7. Matecaña y accesos | Verificar perfiles de accesos, empalmes viales y transiciones entre terminal y plataforma. Las pendientes de pista requieren sus propias referencias. | Revisar silueta y accesos de la terminal existente a partir de fotos verificables. Capturar fachadas, circulación exterior y vista aérea. |

## Entrega de cada zona

1. Codex identifica los tramos con sus IDs, una cámara reproducible y el perfil longitudinal antes y después. Registra qué alturas provienen de datos abiertos y cuáles son estimaciones. Cuando un tramo conserva una pendiente fuerte, deja la referencia o la falta de datos.
2. Antigravity entrega referencias enlazadas, los archivos fuente y GLB modificados cuando corresponda, y capturas a pie con las mismas cámaras. Para Éxito y Victoria, conserva huellas, anclajes e IDs de los modelos ya integrados.
3. La revisión comprueba que se puede llegar desde la aplicación normal, que las vías siguen editables, que el paseo pasa por las uniones intervenidas y que las capturas tienen métricas comparables. El coordinador asigna el turno según [STATE](STATE.md) y el [protocolo](../docs/roadmap/PROTOCOLO-AGENTES.md).

## Primeros dos encargos

**Codex · Calles bajas del viaducto.** Reproduce los cortes que quedan en Calle 4 y el cruce de la vía `1008845798` con el cauce. Compara las cotas de origen, el terreno acondicionado y la superficie de la calzada. Entrega el perfil del tramo y la comprobación a pie, con control de la holgura del tablero y de los puentes cercanos.

**Antigravity · Éxito y Centro Comercial Victoria.** Usa los modelos de `bd0d15d` como punto de partida. Prioriza el acceso más visible de cada edificio. Registra en una tabla qué elemento se ve en la foto y qué cambió en el GLB. Verifica que entradas y marquesinas se alineen con la acera, y entrega dos comparativas desde la Calle 17 y la plaza. Si una referencia contradice una cota de calle, documenta el punto para Codex.

Referencias del proyecto: [guía visual](../docs/GUIA-VISUAL-PEREIRA-2050.md), [Ciudad Victoria](../docs/evidence/G1/CIUDAD-VICTORIA-1/README.md) y [encargo de Circunvalar](2026-11-16-CIRCUNVALAR-1-encargo.md).
