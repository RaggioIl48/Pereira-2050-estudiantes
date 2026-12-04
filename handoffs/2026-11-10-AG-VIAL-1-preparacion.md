# AG-VIAL-1 — Road Editor Preparation Plan

## 1. Findings & Current Baseline

- **Inspector component**: [`RoadProperties`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/RoadProperties.tsx:15>) accepts [`RoadPropertiesProps`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/RoadProperties.tsx:10>) (`{ road: Road; nodeId: string | null }`), reads `dispatch` from [`useProjectStore`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/state/projectStore.ts:37>), and exposes controls for `label`, `type`, `width`, `bridge`, `removeRoadNode`, and `deleteRoad`.
- **Numeric input contract**: [`NumericField`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:18>) validates finite numbers against `[min, max]` ([`lines 53-73`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:53>)), commits on `Enter` ([`lines 147-151`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:147>)), valid blur ([`lines 134-139`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:134>)), or valid unmount ([`lines 87-105`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:87>)), skips no-op commits ([`line 126`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:126>)), and discards invalid drafts on blur or `Escape` ([`lines 140-160`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:140>)).
- **Node movement & junctions**: [`moveRoadNode`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:82>) checks finiteness and node existence, clamps target coordinates via [`clampToWorld`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:8>) and [`getWorldBounds`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/bounds.ts:4>), resolves shared junction members via [`junctionOf`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:39>) ([`lines 87-88`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:87>)), and moves all joined nodes together in a single store transition.
- **Undo/redo & selection**: [`useProjectStore.dispatch`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/state/projectStore.ts:42>) records a single undo entry per committed dispatch via `record` ([`lines 31-35`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/state/projectStore.ts:31>)). [`Selection`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/state/editorStore.ts:5>) already includes `{ kind: "roadNode"; roadId: string; nodeId: string }`.
- **Tool hint**: [`ToolHint`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/ToolHint.tsx:8>) hides when `activeTool === "select"` and needs no changes for inspector node editing.

## 2. Missing Prerequisites

- **None for AG-V1**: [`Road`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/types.ts:40>) already includes `tunnel?: boolean` ([`line 47`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/types.ts:47>)) and `layer?: number` ([`line 48`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/types.ts:48>)).
- **Deferred until Codex's contract**: `lanes`, `speed`, `oneway`, and provenance are absent in [`Road`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/types.ts:40>) and [`updateRoad`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:65>) and must not be added.

## 3. Exact Helper Signatures

In [`src/ui/RoadProperties.tsx`](file:///C:/Users/Usuario%20Admin/Documents/Claude%20projects/Pereira%203D/src/ui/RoadProperties.tsx):

```ts
export interface SelectedRoadNodeInfo {
  node: RoadNode;
  index: number; // 0-based; display as `${index + 1} de ${road.nodes.length}`
}

export function resolveSelectedNode(
  road: Road,
  nodeId: string | null
): SelectedRoadNodeInfo | null;

function commitNodeAxis(
  dispatch: ProjectState["dispatch"],
  road: Road,
  selected: SelectedRoadNodeInfo,
  axis: "x" | "z",
  nextValue: number
): void;
```

- `resolveSelectedNode` returns `null` when `nodeId === null` or `road.nodes.findIndex((n) => n.id === nodeId) === -1`.
- `commitNodeAxis` calls `dispatch(moveRoadNode, road.id, selected.node.id, axis === "x" ? { x: nextValue, z: selected.node.position.z } : { x: selected.node.position.x, z: nextValue })`.
- World bounds are read via `const bounds = getWorldBounds(useProjectStore((s) => s.project))` ([`bounds.ts:4-6`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/bounds.ts:4>)).

## 4. Proposed UI Arrangement

Inside [`RoadProperties`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/RoadProperties.tsx:32>):

1. **Existing controls (unchanged)**: `road-name`, `road-type`, `road-width`, `road-bridge` ([`lines 34-96`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/RoadProperties.tsx:34>)).
2. **Road facts (`dl.road-facts`, [`lines 99-104`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/RoadProperties.tsx:99>))**:
   - Keep `Longitud` and `Nodos`.
   - When `road.tunnel === true`, render `<dt>Túnel</dt><dd data-testid="road-tunnel">Sí</dd>`.
   - When `road.layer !== undefined`, render `<dt>Nivel OSM (layer)</dt><dd data-testid="road-layer">{road.layer}</dd>`.
3. **Selected node editor (`div[data-testid="road-node-editor"]`)**, rendered only when `selected !== null`:
   - Read-only metadata in `dl.road-node-facts`:
     - `<dt>ID nodo</dt><dd data-testid="road-node-id">{selected.node.id}</dd>`
     - `<dt>Posición en la vía</dt><dd data-testid="road-node-order">{selected.index + 1} / {road.nodes.length}</dd>`
   - Coordinate inputs via [`NumericField`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:18>):
     - `id="road-node-x"`, `label="Posición X (m)"`, `value={selected.node.position.x}`, `min={bounds.minX}`, `max={bounds.maxX}`, `errorMessagePrefix="Límite"`, `testId="road-node-x"`, `errorTestId="error-road-node-x"`.
     - `id="road-node-z"`, `label="Posición Z (m)"`, `value={selected.node.position.z}`, `min={bounds.minZ}`, `max={bounds.maxZ}`, `errorMessagePrefix="Límite"`, `testId="road-node-z"`, `errorTestId="error-road-node-z"`.
4. **Actions row ([`lines 111-138`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/RoadProperties.tsx:111>))**:
   - Gate `btn-remove-node` on `selected !== null` instead of raw `Boolean(nodeId)` so stale node IDs do not expose a no-op remove button.

## 5. Verification Plan & Named Tests

### Integration tests in [`tests/integration/RoadProperties.test.tsx`](file:///C:/Users/Usuario%20Admin/Documents/Claude%20projects/Pereira%203D/tests/integration/RoadProperties.test.tsx)
1. `"muestra ID estable, orden del nodo y campos X/Z al seleccionar un nodo"`: renders with `nodeId="node-2"`, expects `road-node-id` to be `"node-2"`, `road-node-order` to be `"2 / 2"`, and inputs `Posición X (m)` / `Posición Z (m)` with values `"100"` and `"0"`.
2. `"editar Posición X conserva Z, actualiza longitud y permite undo/redo en un paso"`: commits `X = 150` on `node-2`; expects `position` `{ x: 150, z: 0 }`, `undo()` restores `{ x: 100, z: 0 }`, `redo()` restores `{ x: 150, z: 0 }`.
3. `"editar un nodo en intersección compartida mueve los nodos conectados en otras vías"`: connects `road-test-1/node-2` and `road-test-2/node-a` with [`connectNodes`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:123>), commits `Z = 45` in [`RoadProperties`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/RoadProperties.tsx:15>), and expects both roads' joined nodes at `{ x: 100, z: 45 }`.
4. `"entrada vacía o fuera de límites muestra error y preserva las coordenadas del nodo"`: enters `""` or `"250"` (outside `[-200, 200]`) + `Enter`, expects `error-road-node-x` visible and store coordinates unchanged; `blur` clears error and restores `"100"`.
5. `"nodeId inexistente o obsoleto oculta el editor de nodo y mantiene usable el inspector de vía"`: renders with `nodeId="stale-node"`, expects `road-node-editor` and `btn-remove-node` absent while `road-width` still commits changes.
6. `"muestra tunnel y layer (Nivel OSM) en solo lectura solo cuando están definidos"`: verifies `road-tunnel` and `road-layer` are absent by default and rendered when `tunnel: true, layer: -1` are present on `Road`.

### E2E test in [`tests/e2e/g1-road-editing.spec.ts`](file:///C:/Users/Usuario%20Admin/Documents/Claude%20projects/Pereira%203D/tests/e2e/g1-road-editing.spec.ts)
- `"seleccionar nodo de carretera, editar coordenada X/Z en el inspector y deshacer con btn-undo"`: selects a road node, verifies `road-node-id`, `road-node-x`, and `road-node-z` in the panel, commits a new `X` value, verifies `Longitud` updates, clicks `btn-undo`, and confirms `road-node-x` reverts and zero console errors occur.

## 6. Concrete UI Limitations

- [`moveRoadNode`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:82>) does not enforce `MIN_NODE_DISTANCE_M` (`0.01 m`, [`line 6`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:6>)), so typing coordinates identical to an adjacent node on the same road is permitted by the domain command.
- Moving a node via coordinate input does not auto-snap or create new junctions with nearby roads (only [`planRoad`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/roadTool.ts:155>) and [`connectNodes`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:123>) create junctions).
- `layer` is an ordinal OSM stacking tag, not elevation in metres.

## 7. Reusable Learnings

1. [`moveRoadNode`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:82>) propagates movement to all junction peers automatically via [`junctionOf`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/commands/roads.ts:39>); UI code must never loop over connected roads manually.
2. [`NumericField`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:87>) auto-commits valid dirty drafts on unmount, so switching selected nodes while a valid draft is open commits to the previous node unless `onCommit` closes over that specific node's ID and coordinates.
3. [`getWorldBounds`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/domain/bounds.ts:4>) reads `project.metadata.bounds ?? WORLD_BOUNDS`, ensuring [`NumericField`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/ui/NumericField.tsx:18>) automatically adapts when Codex expands dataset bounds.
4. Gating `btn-remove-node` on `resolveSelectedNode(road, nodeId) !== null` rather than raw `nodeId` prevents stale selection references from rendering dead actions.
5. Each `dispatch(moveRoadNode, ...)` call outside a transaction creates exactly one undo entry in [`useProjectStore`](</C:/Users/Usuario Admin/Documents/Claude projects/Pereira 3D/src/state/projectStore.ts:31>) when the position changes, and is a no-op in history when the coordinate is unchanged.


## Codex review of this preparation

The read-only job completed successfully through the local Antigravity CLI. Source edits and test execution are still pending. The implementation should key each coordinate NumericField by road ID, node ID and axis to keep a pending draft attached to its original node when selection changes. Add a regression scenario for that transition. Reuse the existing domain command directly; the proposed extra helper functions are optional, not a new architecture contract. ToolHint needs no change for this inspector feature.

