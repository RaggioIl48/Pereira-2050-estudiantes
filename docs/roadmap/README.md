# Hoja de ruta — del editor al primer simulador de ciudad

> **Cambio de rumbo (2026-11-06, D-023):** la siguiente gran fase es
> [G1 — prototipo navegable de Pereira](G1-prototipo-pereira.md), sobre datos reales. G1 sustituye a F2 y
> F3 como siguiente paso y reutiliza sus tarjetas donde lo indica. F1-A quedó aprobado; el resto de F1 se
> repartió en G1 (D-026). F4 a F9 siguen como plan de simulación para después de G1, y se revisarán
> entonces, porque asumen una maqueta de 400 m. Donde este documento contradiga a G1, manda G1.

Autor: Claude Code (arquitecto). Fecha: 2026-11-06.
Estado: **APROBADA por el usuario el 2026-11-06**, con todas las decisiones de abajo (registradas en `docs/DECISIONS.md`). `AGENTS.md` enmendado e integrado en `main` el 2026-11-06 (F0-T2 y D-022). Pendiente del usuario: configurar la identidad de Git (F0-T3).

Cómo leer esto: este archivo da la vista general y las decisiones. Cada agente lee además
[PROTOCOLO-AGENTES.md](PROTOCOLO-AGENTES.md) y **solo la tarjeta de su tarea** en el archivo de la fase.

## Destino

Un simulador local de una ciudad conceptual, inspirada en el entorno de la Plaza de Bolívar de
Pereira, donde personas simuladas viven, se desplazan, trabajan, gastan y participan en la vida
cultural. Todo se construye sobre los datos editables del editor. **No es una reproducción de la
ciudad real ni predice nada sobre ella** (`AGENTS.md`, regla 6).

## Fases

| Fase | Entrega | Tareas | Versión al cerrar | Archivo |
|---|---|---|---|---|
| **F0** | Equipo y repositorio listos | 3 | — | [F0-F1](F0-F1-preparacion-y-cierre-t1.md) |
| **F1** | T1 cerrada (remediación) | 7 | `v0.1.0` | [F0-F1](F0-F1-preparacion-y-cierre-t1.md) |
| **F2** | Editor MVP completo: los 11 criterios del spec | 10 | `v0.2.0` | [F2](F2-editor-mvp.md) |
| **F3** | Base para simular: deshacer, cruces, grafo vial | 6 | `v0.3.0` | [F3](F3-base-para-simular.md) |
| **F4** | Motor de simulación: reloj, ticks, determinismo | 6 | `v0.4.0` | [F4](F4-motor-simulacion.md) |
| **F5** | Ciudadanos: hogares, trabajo, necesidades | 5 | `v0.5.0` | [F5](F5-ciudadanos.md) |
| **F6** | Transporte: rutas, vehículos, congestión, buses | 5 | `v0.6.0` | [F6](F6-transporte.md) |
| **F7** | Economía: dinero, salarios, comercio, presupuesto | 4 | `v0.7.0` | [F7](F7-economia.md) |
| **F8** | Cultura: eventos, intereses, vitalidad | 4 | `v0.8.0` | [F8](F8-cultura.md) |
| **F9** | Simulador integrado y equilibrado | 4 | `v1.0.0` | [F9](F9-integracion.md) |

**Orden estricto, sin saltos.** Cada fase depende de la anterior, por estas razones:

- **F3 antes de F6:** hoy cada nodo pertenece a una sola carretera (D-006). Sin `Junction` la red
  son tramos sueltos y ninguna persona podría ir de una calle a otra.
- **F5 antes de F6 y F7:** el transporte y la economía son consecuencias de lo que hace la gente.
  Sin ciudadanos no hay viajes ni salarios.
- **F7 antes de F8:** los eventos culturales tienen efecto económico, y ese efecto debe poder
  medirse.

## Lotes por fase (D-021)

Cada agente trabaja por **lotes** de hasta 4 tarjetas, revisados de una vez (reglas en
[PROTOCOLO-AGENTES.md](PROTOCOLO-AGENTES.md)). Los agentes se turnan: un lote de OpenCode con la
lógica, y después uno de Antigravity que construye la interfaz sobre ella. El orden respeta las
dependencias de cada tarjeta.

| Fase | Lotes, en orden |
|---|---|
| **F1** | **F1-A** Antigravity: T1, T2, T3 → **F1-B** Antigravity: T4, T5, T6 → T7 cierre |
| **F2** | **F2-O1** OpenCode: T1, T3🔒, T5 → **F2-A1** Antigravity: T2, T4, T6, T7 → **F2-A2** Antigravity: T8, T9, T10 |
| **F3** | **F3-O1** OpenCode: T1, T3🔒, T6 → **F3-A1** Antigravity: T2, T4, T5 |
| **F4** | **F4-O1** OpenCode: T1, T2, T3, T5 → **F4-A1** Antigravity: T4, T6 |
| **F5** | **F5-O1** OpenCode: T1🔒, T2, T3, T4 → **F5-A1** Antigravity: T5 |
| **F6** | **F6-O1** OpenCode: T1, T2, T3, T4🔒 → **F6-A1** Antigravity: T5 |
| **F7** | **F7-O1** OpenCode: T1, T2, T3 → **F7-A1** Antigravity: T4 |
| **F8** | **F8-O1** OpenCode: T1🔒, T2, T3 → **F8-A1** Antigravity: T4 |
| **F9** | **F9-O1** OpenCode: T1, T2 → **F9-A1** Antigravity: T3, T4 |

Un lote no tiene por qué cerrar la fase; la puerta de fase llega tras el último. 🔒 marca las
tarjetas con migración de esquema, que la revisión mira primero.

## Por qué esta arquitectura de simulación

```
 UrbanProject (editable, se exporta)
      │ compileWorld()            ← solo al entrar en modo Simular
      ▼
 SimWorld (inmutable, derivado)
      │
      ▼
 stepSimulation(world, state) ──► SimState (siguiente tick)   ← src/sim: puro, sin React ni Three
      │                                │
      │                                ├─► simStore ─► paneles
      │                                └─► mallas instanciadas (solo lectura)
      ▼
 mismo seed + mismo proyecto = misma historia, bit a bit
```

El determinismo es la pieza que sostiene todo lo demás. Una simulación con azar sin control no se
puede probar: un fallo del día 30 no se reproduce. Con semilla fija, cada error es repetible y
cada prueba puede comparar un hash exacto. Por eso todo `src/sim` es puro y queda prohibido usar
`Math.random`, `Date.now` y `new Date()` dentro de esa carpeta.

## Decisiones aprobadas

Registradas en `docs/DECISIONS.md` (F0-T1).

### Nuevas

| Id | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| **D-013** | El simulador pasa a ser el objetivo del producto. `specs/01` sigue vigente para F1 y F2; sus exclusiones de tráfico y simulación dejan de aplicar desde F4. Terremotos, emergencias y robots siguen fuera. | D-002 («editor antes que simulador») se respeta: primero el editor. | Empezar a simular ya: no hay carreteras en pantalla ni persistencia. |
| **D-014** | Dos implementadores, **por turnos y por lotes (D-021)**: Antigravity para `src/ui`, `src/scene` y E2E; OpenCode para `src/domain`, `src/persistence`, `src/sim` y sus pruebas. Quien no implementó una fase puede auditarla en solo lectura. | La lógica pura se verifica con pruebas sin navegador; lo visual necesita navegador. Además se recupera la auditoría independiente perdida. | Todo en Antigravity: más simple. Si no se aprueba D-014, todas las tarjetas pasan a Antigravity sin otro cambio. |
| **D-015** | Se usa el orden aprobado en D-012 y la numeración del plan de arquitectura. El backlog de `STATE.md` y del handoff (T2…T6) queda sustituido. | Esos textos contradecían a D-012: ponían la persistencia al final. | — |
| **D-016** | Motor: 1 tick = 2 s simulados; un día = 43 200 ticks; funciones puras; semilla explícita; estado separado de `UrbanProject`. | 2 s da pasos de 2,8 m a pie y 16,7 m en coche a 30 km/h, adecuados a calles de ~80 m. Con 1 minuto por tick un coche cruzaría el mundo entero en un solo paso. | Tick de 1 minuto; descartado por lo anterior. |
| **D-017** | Dos modos: **Editar** y **Simular**. Al simular, el proyecto queda bloqueado. Volver a Editar conserva la simulación; si se cambia el proyecto, esta se descarta tras confirmar. | Evita el caso más difícil: borrar un edificio con gente dentro. | Edición en caliente: mucho más cara; se puede reconsiderar después de `v1.0.0`. |
| **D-018** | El esquema evoluciona por migraciones: v2 cruces (F3), v3 capacidades (F5), v4 líneas de bus (F6), v5 eventos (F8). Todo archivo antiguo debe seguir abriendo. | Es lo que justifica el registro de `migrate.ts`. | — |
| **D-019** | Contenido neutro: moneda ficticia (`cr`), catálogos genéricos, nombres como «Residente 17». Los parámetros son valores de diseño, no datos reales. No se atribuyen costumbres, cifras ni eventos a Pereira; el contenido cultural real, si se desea, lo aporta el usuario como datos. | Regla 6 y `specs/01` («no inventar»). Inventar cultura local sería peor que no tenerla. | — |
| **D-020** | La edición de `Area` pasa de T7 a F3-T5. | No es criterio del MVP y aligera F2. D-005 decía «a partir de T7», así que no lo contradice. | — |

### De la remediación de T1 (`reviews/REMEDIATION_PLAN_01.md` §1)

| Id | Decisión |
|---|---|
| **D-1** Campos numéricos | Borrador local, confirmar con `Enter` o `blur`, `Esc` descarta. |
| **D-2** Arrastre | Exige selección previa y un umbral de 4 px. |
| **D-3** Etiquetas | `Volumen religioso 1`, `Volumen institucional 1`, `Volumen comercial 1`. Sustituyen a las actuales, que nombran edificios reales («Catedral Nuestra Señora de la Pobreza», «Palacio Municipal»). |
| **D-8** Radianes | Los datos persistidos siempre van en grados. `domain/geometry` puede devolver radianes porque es una derivación hacia el render, no un dato. Sin cambios de código. |
| D-4, D-5, D-6, D-7 | Se usa la recomendación del plan; detalle en `docs/DECISIONS.md`. |

### Sobre craft-anything

No se usa. Es una herramienta para analizar software existente y reconstruirlo; su página principal no trata de Los Sims ni de simulación urbana. La simulación se diseña aquí con mecánicas propias, sin copiar ni descompilar ningún juego.

## Qué queda fuera de esta hoja de ruta

- Datos geográficos reales, topografía, importación de mapas.
- Terremotos, emergencias, robots (D-002).
- Multiusuario, cuentas, backend, nube, telemetría (regla 11).
- Edición del proyecto con la simulación en marcha (D-017).
- Semáforos y simulación coche a coche (F6 usa un modelo de congestión por tramo).

## Riesgos principales

| Riesgo | Mitigación |
|---|---|
| Los agentes se salen del alcance o debilitan pruebas | Archivos permitidos por tarjeta; evidencia RED obligatoria; revisión contra la tarjeta. |
| Interfaces incompatibles entre los dos implementadores | Las firmas están fijadas en las tarjetas; cambiarlas obliga a parar y avisar. |
| Rendimiento con muchos ciudadanos | Presupuesto medido desde F5 (≤ 2 ms por tick con 1000 ciudadanos), no al final. |
| El equilibrio económico no converge | F9 lo trata como trabajo propio, con informe automático. Los parámetros viven en un único archivo. |
| El detalle de F6 a F9 envejece | El arquitecto revisa las tarjetas de cada fase al abrirla (puerta de fase). Lo aprendido en F4 y F5 puede cambiarlas. |

## Valores numéricos

Todos los parámetros de F5 a F8 (ritmos de necesidades, salarios, capacidades) son **valores
iniciales de diseño**, elegidos para ser plausibles, sin calibración ni respaldo empírico. F9 los
ajusta. No deben citarse como datos sobre ninguna ciudad.
