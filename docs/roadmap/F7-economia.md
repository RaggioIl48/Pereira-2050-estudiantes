# F7 — Economía

**Objetivo:** el dinero circula entre hogares, comercios y ayuntamiento, y sus decisiones cambian lo que hace la gente.
**Rama:** `fase/f7-economia`. **Moneda ficticia:** créditos (`cr`), en **enteros** (D-019).

**Invariante central:** el dinero no se crea ni se destruye. Hay una cuenta `external` (el mundo exterior), que puede ser negativa, y la suma de **todas** las cuentas, incluida esa, es **siempre 0**. Es la prueba más valiosa de la fase: detecta casi cualquier error contable.

**Puntos de ataque:** hogar sin dinero; comercio sin clientes o sin empleados; todos los comercios cerrados; impuesto al 0 % y al 100 %; división que deja restos; ciudad sin ayuntamiento (sin edificios institucionales); trabajadores de fuera; partida guardada a medio día.

**Parámetros (`src/sim/params.ts`):** `INITIAL_HOUSEHOLD_CR = 1000`, `INITIAL_BUSINESS_CR = 5000`, `INITIAL_MUNICIPAL_CR = 20000`, `WAGE_PER_DAY_CR = 40`, `MUNICIPAL_WAGE_PER_DAY_CR = 40`, `RENT_PER_DAY_CR = 10`, `PENSION_PER_DAY_CR = 25`, `MEAL_PRICE_CR = 16`, `LEISURE_PRICE_CR = 8`, `BUS_FARE_CR = 2`, `MUNICIPAL_TRANSFER_PER_DAY_CR = 2500`, `DEFAULT_TAX_RATE = 0.1`, `BANKRUPTCY_DAYS = 7`, `LEDGER_RETENTION = 1000`.

**Cuenta de coherencia de estos valores en la semilla** (aproximada; F9 la afina): 240 residentes gastan unos 24 cr/día cada uno, lo que suma unos 5760 cr; los 144 empleos comerciales cuestan 5760 cr/día. El comercio queda, por tanto, justo en equilibrio. El ayuntamiento paga unos 2360 cr de salarios y 900 de pensiones, e ingresa unos 800 de impuestos; la transferencia exterior cubre la diferencia.

---

### F7-T1 — Cuentas y libro contable
OpenCode · M · Depende de: F6
**Archivos:** `src/sim/economy/ledger.ts` (nuevo), `src/sim/params.ts`, `src/sim/types.ts`, `src/sim/world.ts`, `src/sim/population.ts`, `tests/unit/sim/economy/ledger.test.ts` (nuevo)
**Contrato:**
```ts
type AccountId = string;   // "citizen:<id>" | "building:<id>" | "municipal" | "external"
interface Transaction { tick: number; from: AccountId; to: AccountId; amount: number; reason: TransactionReason }
type TransactionReason = "wage" | "rent" | "pension" | "meal" | "leisure" | "tax" | "fare" | "ticket" | "seed" | "transfer";
interface Economy { accounts: Record<AccountId, number>; ledger: Transaction[]; taxRate: number; closedBusinessIds: string[] }
SimState.economy: Economy
transfer(economy: Economy, tx: Omit<Transaction, "tick">, tick: number): Economy
canAfford(economy: Economy, account: AccountId, amount: number): boolean
totalMoney(economy: Economy): number
```
- Solo `external` puede quedar en negativo. Una transferencia sin fondos o con importe no entero o ≤ 0 devuelve la misma referencia.
- Dotación inicial con `transfer` desde `external`, motivo `seed`. Solo edificios `comercial` tienen cuenta `building:`. Solo los residentes locales tienen cuenta `citizen:`.
**Pruebas:** `totalMoney` = 0 tras cada operación; sin fondos; importes 0, negativos y con decimales; `ledger` conserva como máximo `LEDGER_RETENTION` entradas sin alterar saldos; determinismo.
**Hecho si:** todas pasan.

### F7-T2 — Flujos diarios y consumo
OpenCode · L · Depende de: F7-T1
**Archivos:** `src/sim/systems/economy.ts`, `src/sim/economy/flows.ts` (nuevos), `src/sim/systems/activity.ts`, `src/sim/systems.ts`, `src/sim/kpis.ts`, `src/sim/transport/transit.ts`, `tests/unit/sim/economy/flows.test.ts` (nuevo), `tests/unit/sim/activity.test.ts`
**Contrato:**
- Cierre de día (cada `TICKS_PER_DAY`), en este orden fijo y por id:
  1. Salario: empleador → trabajador, solo si **acudió** ese día. Comercio: `WAGE_PER_DAY_CR` desde su cuenta. Institucional y religioso: `MUNICIPAL_WAGE_PER_DAY_CR` desde `municipal`.
  2. Impuesto: el empleado paga `floor(salario × taxRate)` a `municipal`.
  3. Alquiler: hogar local → `external`, `RENT_PER_DAY_CR`. Sin fondos: suma `state.stats.unpaidRent`, sin expulsión.
  4. Pensión: `municipal` → retirado. Sin fondos: no se paga y suma `state.stats.unpaidPensions`.
  5. Transferencia: `external` → `municipal`, `MUNICIPAL_TRANSFER_PER_DAY_CR`, motivo `transfer`.
  - Trabajadores de fuera: su empleador paga el salario completo a `external`, si acudieron. No pagan impuesto ni alquiler aquí.
- Consumo al entrar en un comercio: `MEAL_PRICE_CR` si el motivo fue el hambre; `LEISURE_PRICE_CR` si fue ocio.
- **Decisión afectada:** quien no pueda pagar no elige ese lugar; come en casa y el ocio se limita a lugares gratuitos (plazas y lugares no comerciales).
- Bus: tarifa `fare` de `BUS_FARE_CR` hacia `municipal` para residentes locales; sin fondos se camina.
- `CityKpis`: `avgHouseholdCr`, `municipalCr`, `openBusinesses`, `unemploymentRate`.
**Pruebas:** un día con valores exactos en una ciudad mínima; quien no acudió no cobra; `totalMoney` = 0 tras 30 días; un hogar sin dinero sigue vivo y sin bloqueos; `taxRate` 0 y 1; el redondeo nunca crea dinero.
**Hecho si:** el invariante resiste 30 días en la semilla.

### F7-T3 — Quiebra y empleo
OpenCode · M · Depende de: F7-T2
**Archivos:** `src/sim/economy/labor.ts` (nuevo), `src/sim/systems/economy.ts`, `src/sim/systems/activity.ts`, `src/sim/occupancy.ts`, `tests/unit/sim/economy/labor.test.ts` (nuevo)
**Contrato:**
- Comercio con saldo < 0 tras pagar, o sin poder pagar la nómina, durante `BANKRUPTCY_DAYS` seguidos: pasa a `closedBusinessIds`. Sus empleados quedan `unemployed`, no recibe visitas y su saldo se transfiere a `external`.
- Reapertura: tras 14 días cerrado, si hay ≥ 5 desempleados locales, reabre con `INITIAL_BUSINESS_CR` desde `external`.
- Búsqueda: cada mañana (08:00), cada desempleado, por id, toma una vacante si existe. Reasignar a un trabajador de fuera no es necesario.
- Un cierre es un estado de la simulación: **no cambia `UrbanProject`**.
**Pruebas:** ciudad donde un comercio sin clientes quiebra exactamente el día 7; sus empleados pasan a desempleados; otra vacante los absorbe; reapertura; **cadena:** cerrar un comercio reduce los ingresos de otros en un escenario fijado; `totalMoney` = 0.
**Hecho si:** todas pasan.

### F7-T4 — Panel de economía
Antigravity · M · Depende de: F7-T3
**Archivos:** `src/ui/EconomyPanel.tsx`, `src/ui/LineChart.tsx` (nuevos), `src/ui/CityPanel.tsx`, `src/ui/CitizenProperties.tsx`, `src/ui/PropertiesPanel.tsx`, `src/state/simStore.ts` (solo añadir `setTaxRate`), `src/sim/economy/ledger.ts` (solo añadir `setTaxRate(economy, rate)` puro), `src/scene/BuildingMesh.tsx`, `tests/integration/EconomyPanel.test.tsx` (nuevo), `tests/e2e/f7-economy.spec.ts` (nuevo), `docs/MANUAL_TESTS.md`, `docs/evidence/F7/*`, `docs/LIMITATIONS.md`
**Contrato:**
- Panel: saldo municipal, dinero medio por hogar, desempleo, comercios abiertos y últimas 20 transacciones.
- Gráficas SVG con `LineChart`, sin dependencias nuevas, con ejes, unidad y día.
- Control de impuesto (0 a 50 %) en Simular. Solo cambia `economy.taxRate`, nunca el proyecto.
- Comercio cerrado: se muestra atenuado, con la etiqueta **Cerrado** en su panel (no solo por color).
- Panel del ciudadano: dinero. Panel del comercio: saldo, empleados, clientes del día.
- Etiquetar siempre como `cr`. `LIMITATIONS.md`: es un modelo didáctico, no un modelo económico de Pereira.
**Pruebas:** integración del panel y del impuesto. E2E: correr varios días a ×300; las cifras cambian y no hay errores. Manual: subir el impuesto al 50 % y observar el saldo municipal, con evidencia.
**Hecho si:** una quiebra se puede seguir en la interfaz hasta el aumento del desempleo. Merge a `main` y etiqueta `v0.7.0`.
