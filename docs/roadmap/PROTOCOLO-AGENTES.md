# Protocolo de implementación — Antigravity y OpenCode

Complementa `docs/WORKFLOW_2AGENTS.md`. El testigo `handoffs/STATE.md` se mantiene.
**D-021 y D-024** están vigentes: en la fase G1, Claude Code implementa el núcleo y Antigravity la
interfaz, por turnos y por lotes. La tabla de lotes de G1 está en `G1-prototipo-pereira.md`.

## Reparto (fase G1)

| Agente | Trabaja en | Por qué |
|---|---|---|
| **Claude Code** | Datos, modelo, persistencia, render a escala, cámaras, recorrido, `docs/`, `handoffs/` | Definen la arquitectura y dependen entre sí |
| **Antigravity** | Paneles y formularios (`src/ui`), `tests/integration`, `tests/e2e`, `docs/MANUAL_TESTS.md`, `docs/evidence` | Contratos ya fijados; requieren navegador |
| **OpenCode** | Auditoría en solo lectura en las puertas de fase | Mirada independiente |
| **Usuario** | Aprueba, pasa el turno, hace la prueba manual de cada puerta de fase | — |

La tarjeta manda: su lista **Archivos** prevalece sobre esta tabla.

**Solo un agente modifica el repositorio a la vez** (`AGENTS.md`, regla 1). Los agentes se turnan por
lotes, no por tarjetas.

## Formato de una tarjeta

```
### F2-T1 — Título
Agente · Tamaño (S/M/L) · Depende de
Archivos:  rutas exactas que se pueden crear o modificar; todo lo demás está prohibido
Contrato:  firmas, valores y reglas exactas
Pruebas:   casos que deben existir y fallar primero
Hecho si:  condición verificable, además de la lista común
```

## Lotes

Un **lote** son de 2 a 4 tarjetas consecutivas del mismo agente, fijadas de antemano en la tabla
«Lotes por fase» de [README](README.md). El agente las implementa seguidas, en una sola sesión,
**sin esperar revisión entre ellas**. La revisión llega al final del lote.

1. **Orden y dependencias.** Las tarjetas van en el orden de la tabla. Ningún lote depende de otro
   que aún no se haya revisado y ajustado.
2. **Un commit por tarjeta**, con la suite completa en verde antes de pasar a la siguiente. Tras
   cada commit se actualiza el progreso del lote en `handoffs/STATE.md`.
3. **Parada en la tarjeta que falla.** Si una tarjeta dispara una parada obligatoria, falla dos
   intentos, o revela algo que afecta a las siguientes, el agente se detiene ahí: no parchea ni sigue.
   Devuelve el turno con lo completado.
4. **Sesión larga.** Si el contexto se alarga, el agente se detiene en el límite de una tarjeta y
   deja resumen parcial. Reanudar es otra sesión con el mismo lote, desde la tarjeta pendiente.
5. **Un resumen por lote:** `handoffs/<fecha>-<lote>-resumen.md`, con una sección por tarjeta.
6. **Revisión del lote.** Claude Code, en una pasada, commit por commit, contra las tarjetas. Un
   informe corto, hallazgos clasificados (P0 bloquea, P1 se corrige ahora, P2 backlog).
7. **Ronda de ajuste.** Los P0 y P1 los corrige el mismo implementador, en commits `fix:` aparte.
   Una sola ronda; si algo sigue abierto, decide el usuario.
8. **Riesgo aceptado.** Un defecto de la tarjeta 1 se descubre después de haber hecho las
   tarjetas 2 a 4 encima. Para acotarlo: toda tarjeta con migración de esquema (🔒: F2-T3, F3-T3,
   F5-T1, F6-T4, F8-T1) incluye pruebas con archivos reales de la versión anterior, y la revisión
   empieza por ellas. Si la revisión rechaza una 🔒, las tarjetas posteriores del lote se rehacen.

## Lista común de terminado (toda tarjeta)

1. Las pruebas nuevas se escribieron primero y se **vio cómo fallaban**. El resumen incluye esa salida.
2. Pasan `npm run typecheck`, `npm run lint`, `npm run test` y `npm run build`.
3. Si la tarea es visual: pasa `npm run test:e2e`, y `docs/MANUAL_TESTS.md` tiene fila con evidencia
   (captura o JSON). Ningún `Aprobado` sin artefacto.
4. La consola del navegador no muestra errores en el flujo tocado.
5. Ayuda, `docs/LIMITATIONS.md` y textos actualizados si cambió algo que describen.
6. Un commit por tarjeta (Conventional Commits) en la rama de la fase: `fase/f2-editor-mvp`.
7. Progreso del lote actualizado en `handoffs/STATE.md`; al cerrar el lote, resumen y `Turno activo = Claude Code`.

## Paradas obligatorias

Detente, anótalo en el resumen y devuelve el turno, **sin improvisar**, si:

- Necesitas un archivo que no está en **Archivos**.
- Una firma o valor de la tarjeta es imposible o contradice el código.
- Hace falta una dependencia nueva. Ninguna tarjeta las autoriza salvo que lo diga.
- Una prueba existente falla y la tarjeta no pedía cambiar ese comportamiento.
- Dos intentos de arreglar lo mismo fallaron.

## Prohibido

- Debilitar, borrar u omitir (`skip`) una prueba para ponerla en verde.
- Marcar como hecho algo no ejecutado.
- Añadir funciones no pedidas, aunque parezcan útiles: anótalas en el resumen.
- Refactorizar fuera de la tarjeta, o ejecutar comandos destructivos (`AGENTS.md`, regla 12).
- Mutar objetos de Three.js como fuente de verdad. Las mallas se derivan de los datos.
- Dentro de `src/sim`: `Math.random`, `Date.now`, `new Date`, `performance.now`, React, Three, zustand, DOM.
- Afirmar precisión geográfica. Nombrar edificios, calles o lugares reales solo con fuente citada (en la tarjeta o en su `REFERENCIAS.md`), sin inventar eventos ni nombres sin verificar.
- Usar logotipos, marcas comerciales o identidad visual de una empresa en texturas, geometría o textos. Un edificio comercial se representa como volumen y fachada, sin su marca.

## Reglas de capas

| Capa | Puede importar |
|---|---|
| `src/domain` | nada externo |
| `src/sim` | `src/domain` |
| `src/persistence` | `src/domain`, `src/sim` (solo tipos), `zod` |
| `src/state` | `src/domain`, `src/sim`, `src/seed`, `src/persistence` (solo tipos), `zustand` |
| `src/scene` | `src/domain`, `src/sim` (solo tipos y funciones de derivación), `src/state`, `three`, R3F, drei |
| `src/ui` | `src/domain`, `src/persistence`, `src/state` |

Iteración en `src/sim`: siempre en orden estable (por `id`), para que el resultado sea determinista.

Toda tarjeta que cambie la forma de `SimState` sube `SIM_SCHEMA_VERSION` en `src/sim/constants.ts`. Ese archivo se puede tocar para esto aunque la tarjeta no lo nombre.

## Convenciones

- Idioma: identificadores en inglés; textos visibles en español, como el código actual.
- Comandos de dominio: `(project, ...args) => project`. Si no hay cambio o la entrada es inválida,
  devuelven **la misma referencia**. Los ids nuevos se reciben como argumento; los comandos no generan azar.
- Ids con prefijo, generados en `src/domain/ids.ts`.
- Elementos que usan las pruebas E2E: `data-testid`.

## Ciclo por lote y por fase

```
Usuario: pone Lote activo y Turno activo en STATE.md, abre sesión nueva y pega el prompt
Implementador: tarjeta 1 → commit → tarjeta 2 → commit → … → resumen del lote → turno: Claude Code
Claude Code: revisa el lote en una pasada → informe corto → turno: Usuario
Usuario: decide qué se corrige
Implementador: ronda de ajuste (P0 y P1) → turno: Claude Code (verifica solo los ajustes)
Usuario: aprueba el lote y pone el siguiente
```

- **Puerta de fase:** todos los lotes cerrados → auditoría opcional en solo lectura del otro
  implementador → prueba manual del usuario → merge a `main` y etiqueta → Claude Code revisa las
  tarjetas de la fase siguiente.

## Límite de consumo

Ningún agente puede medir sus propios tokens, así que el límite se aplica por construcción:

1. **Lotes de 2 tarjetas como máximo** mientras dure G1. Se amplía a 4 solo si el usuario lo pide.
2. **Lecturas acotadas:** solo lo que la tarjeta cita, por rango de líneas. No releer archivos que no se tocan.
3. **Paradas obligatorias** (ver arriba): dos intentos fallidos en lo mismo, o un archivo fuera de lista, y el agente se detiene.
4. **Una pasada de corrección** por lote.
5. **Resúmenes de una pantalla:** salida de las pruebas, archivos y hallazgos; sin narración.
6. Cada herramienta muestra su uso. Si una sesión se acerca a su tope, el agente se detiene en el límite de una tarjeta y lo dice.

## Prompts de arranque (copiar y pegar)

Abre una sesión nueva por lote. Reemplaza `<LOTE>` (por ejemplo `F1-A`), `<TARJETAS>` (sus ids) y
`<ARCHIVO>` (el archivo de la fase en `docs/roadmap/`) antes de enviar.

### A Antigravity

```
Proyecto Pereira 3D. Eres el implementador de interfaz y escena 3D.
Lee, en este orden y nada más:
1. handoffs/STATE.md. Si "Turno activo" no es Antigravity o el "Lote activo" no es <LOTE>, detente y avísame.
2. prompts/antigravity-implementer-2agents.md (tu rol y tus reglas)
3. docs/roadmap/PROTOCOLO-AGENTES.md (en especial la sección "Lotes")
4. Las tarjetas <TARJETAS> en docs/roadmap/<ARCHIVO>. Lee solo esas tarjetas, el encabezado de la fase y lo que las tarjetas citan.
5. Solo los archivos de src/ que las tarjetas nombran o que estos importan directamente.

Implementa las tarjetas del lote en orden, una tras otra, sin esperar mi revisión entre ellas.
Cada tarjeta: test-first (muestra la prueba fallando), un commit, suite en verde, y actualiza el
progreso en STATE.md. Verifica en el navegador real y deja evidencia. Si una tarjeta dispara una
"parada obligatoria" o falla dos intentos, detente ahí y dímelo; no sigas con la siguiente. Termina
con el resumen del lote y STATE.md como indica el protocolo.
```

### A OpenCode

```
Proyecto Pereira 3D. Eres el implementador de lógica de dominio, persistencia y simulación.
Lee, en este orden y nada más:
1. handoffs/STATE.md. Si "Turno activo" no es OpenCode o el "Lote activo" no es <LOTE>, detente y avísame.
2. prompts/opencode-implementer.md (tu rol y tus reglas)
3. docs/roadmap/PROTOCOLO-AGENTES.md (en especial la sección "Lotes")
4. Las tarjetas <TARJETAS> en docs/roadmap/<ARCHIVO>. Lee solo esas tarjetas y el encabezado de la fase.
5. Solo los archivos de src/ que las tarjetas nombran o que estos importan directamente.

Implementa las tarjetas del lote en orden, una tras otra, sin esperar mi revisión entre ellas.
Cada tarjeta: test-first (muestra la prueba fallando), un commit, suite en verde, y actualiza el
progreso en STATE.md. No toques src/ui ni src/scene. Respeta las firmas al pie de la letra, porque
otro agente programa contra ellas. Si una tarjeta dispara una "parada obligatoria" o falla dos
intentos, detente ahí y dímelo. Termina con el resumen del lote y STATE.md como indica el protocolo.
```

### A OpenCode como auditor (puerta de fase de lo que hizo Antigravity, o viceversa)

```
Proyecto Pereira 3D. Modo solo lectura: no modifiques ningún archivo.
Audita la rama <RAMA> contra docs/roadmap/<ARCHIVO>. Para cada tarjeta di si se cumple su contrato.
Intenta romperlo con los casos de "Puntos de ataque" de la fase.
Por hallazgo, en pocas líneas: id, archivo:línea, pasos de reproducción, impacto.
Si no encuentras nada, dilo; no rellenes. Máximo 2 pantallas de informe.
```

### A Claude Code (revisión de un lote)

```
Lee handoffs/STATE.md y prompts/claude-code-architect-reviewer.md. Revisa el lote <LOTE>: el diff de
cada commit y el resumen del lote contra las tarjetas en docs/roadmap/<ARCHIVO>. Empieza por las
tarjetas con 🔒. Una sola pasada, informe corto.
```
