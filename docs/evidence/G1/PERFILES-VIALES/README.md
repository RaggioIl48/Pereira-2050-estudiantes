# Pendientes y continuidad del pavimento

En la versión base `bd0d15d`, al retirar del terreno los relieves que correspondían a puentes, el corte terminaba de golpe a 15 m del borde. En calles bajas que cruzan el viaducto, esa transición podía introducir varios metros de desnivel en una sola celda. La corrección mezcla gradualmente el corte con el terreno hasta 45 m del borde de las calzadas y pasarelas identificadas del viaducto. Los demás puentes mantienen su regla de corte. La cuadrícula original y las vías editables se conservan.

## Resultados del modelo

El [auditor](../../../../scripts/evidence/audit-road-grades.ts) mide 111.563 intervalos completos de 5 m, separados por segmento de vía, en los ejes de calzadas a nivel de suelo. Compara con la cuadrícula original de 10 m. Las cifras son diagnósticos del modelo y señalan tramos que todavía necesitan referencia.

| Indicador | Antes | Después |
|---|---:|---:|
| Muestras por encima del 30 % | 2.068 | 2.060 |
| Muestras por encima del 50 % | 234 | 214 |
| Muestras cuya pendiente con signo difiere más de 20 puntos frente a la cuadrícula original | 537 | 549 |
| Calle 4 · intervalo inicialmente identificado | 309,3 % | 67,1 % |
| Calle 4 · máximo muestreado en toda la vía | 309,3 % | 138,5 % |
| Carrera 4 · máximo muestreado | 155,3 % | 36,9 % |
| Vía `532101575` · máximo muestreado | 191,3 % | 66,6 % |
| Vía `540455149` · máximo muestreado | 142,2 % | 54,4 % |

El máximo original de toda Calle 4 ya es de 142,3 % en la cuadrícula. El mayor salto añadido del barrido sigue en Pereira–Marsella, en una muestra que da 11,9 % en la cuadrícula y 356,7 % en el modelo actualizado. Estos casos requieren revisar el perfil y el origen de las alturas por separado. El tercer indicador cuenta cambios en cualquier dirección frente a la altura original.

Las capturas todavía muestran cortes de pavimento en Calle 4. El suavizado corrige parte del desnivel y deja visible dónde hace falta ajustar la malla de la calle a la cuadrícula.

En 220 filas de la malla del tablero a más de 40 m de los estribos, la menor distancia vertical al terreno es de 6,83 m al considerar el centro y los dos bordes. El punto de control bajo el viaducto pasó de −26,36 a −25,94 m. En 2.970 puntos de 113 puentes vehiculares, la comparación independiente no encontró nuevas muestras de tablero por debajo del terreno. Estas medidas usan las cotas relativas del simulador.

El cauce y las plazas toman cotas del terreno acondicionado. Los 507 cambios de cuadrícula de al menos 1 mm quedaron a menos de 425 m del centro del viaducto. En la vía `1008845798`, que ya presentaba pendientes extremas, una muestra pasó de 161,8 % a 165,9 %. Conviene medir ese cruce junto con el cauce en la próxima intervención.

## Reproducción

```powershell
node node_modules/vite-node/vite-node.mjs scripts/evidence/audit-road-grades.ts
npm test -- tests/unit/domain/geometry/viaduct.test.ts tests/unit/domain/terrainConditioning.test.ts
```

[Tareas por zona](../../../../handoffs/2026-11-17-perfiles-y-fidelidad-por-zonas.md)


## Capturas

| Vista | Antes | Después |
|---|---|---|
| Calle 4 | [Ver](antes-01-calle-4.png) | [Ver](despues-01-calle-4.png) |
| Carrera 4 | [Ver](antes-02-carrera-4.png) | [Ver](despues-02-carrera-4.png) |

Cada par usa la misma posición, objetivo y campo de visión. Chromium con Radeon 760M, resolución de 1920 × 1080. Medición breve de diagnóstico: 522 → 522 llamadas de dibujo y 7620994 → 7620994 triángulos. [Métricas antes](antes-metrics.json) · [Métricas después](despues-metrics.json).

[Barrido antes](antes-pendientes.json) · [Barrido después](despues-pendientes.json).

Pasaron 340 pruebas de Vitest, tipos, lint y compilación. En Chromium pasó el recorrido a pie por los dos accesos. El caso de edición y Deshacer pasó al repetirlo por separado tras un tiempo de espera al cargar la ciudad.
