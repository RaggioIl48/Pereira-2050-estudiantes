import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { ThreeEvent } from "@react-three/fiber";
import { buildRoadMesh } from "../domain/geometry/roadMesh";
import { previewRoad } from "../domain/roadTool";
import { insertRoadNode, moveRoadNode } from "../domain/commands/roads";
import { ROAD_DEFAULT_WIDTH } from "../domain/constants";
import { generateNodeId } from "../domain/ids";
import { GroundFn } from "../domain/terrain";
import { Road, RoadNode } from "../domain/types";
import { isImmersive, useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { useBridgeDecks, useRoadSurface } from "./RoadsLayer";
import { exceedsDragThreshold, ScreenPoint } from "./interaction/dragThreshold";

const LIFT_M = 0.25;
const COLORS = { draft: "#22c55e", bridge: "#38bdf8", selected: "#0ea5e9", demolish: "#ef4444" };

/** A road surface drawn on top of the network, for previews and highlights. */
const RoadOverlay: React.FC<{ road: Road; decks: ReadonlyMap<string, number>; groundAt: GroundFn; color: string; opacity: number }> = ({
  road,
  decks,
  groundAt,
  color,
  opacity,
}) => {
  const streets = useWorldStore((s) => s.streets);
  const levelled = useRoadSurface();
  const geometry = useMemo(() => {
    const mesh = buildRoadMesh([road], decks, groundAt, false, streets ?? undefined, levelled);
    for (let i = 1; i < mesh.positions.length; i += 3) mesh.positions[i] += LIFT_M;
    const result = new THREE.BufferGeometry();
    result.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    result.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    return result;
  }, [road, decks, groundAt, streets, levelled]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} raycast={() => null} renderOrder={2}>
      <meshBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        side={THREE.DoubleSide}
        polygonOffset
        polygonOffsetFactor={-4}
        polygonOffsetUnits={-4}
      />
    </mesh>
  );
};

const noDecks = new Map<string, number>();

/** What the road tool will build: the drafted points plus the point under the cursor. */
const RoadDraftPreview: React.FC = () => {
  const draft = useEditorStore((s) => s.roadDraft);
  const snap = useEditorStore((s) => s.roadSnap);
  const type = useEditorStore((s) => s.newRoadType);
  const project = useProjectStore((s) => s.project);
  const groundAt = useWorldStore((s) => s.groundAt);

  const points = useMemo(() => [...(draft ?? []), ...(snap ? [snap] : [])], [draft, snap]);
  const preview = useMemo(() => previewRoad(project, points, groundAt), [project, points, groundAt]);
  const road = useMemo<Road | null>(
    () =>
      preview.positions.length >= 2
        ? {
            id: "draft",
            type,
            width: ROAD_DEFAULT_WIDTH[type],
            nodes: preview.positions.map((position, i) => ({ id: `draft_${i}`, position })),
          }
        : null,
    [preview, type]
  );

  return (
    <group name="road-draft">
      {road && (
        <RoadOverlay road={road} decks={noDecks} groundAt={groundAt} color={preview.bridge ? COLORS.bridge : COLORS.draft} opacity={0.6} />
      )}
      {(draft ?? []).map((p, i) => (
        <mesh key={i} position={[p.position.x, groundAt(p.position.x, p.position.z) + 1, p.position.z]} raycast={() => null}>
          <sphereGeometry args={[1.2, 12, 8]} />
          <meshBasicMaterial color={COLORS.draft} />
        </mesh>
      ))}
      {snap && (
        <mesh
          position={[snap.position.x, groundAt(snap.position.x, snap.position.z) + 0.6, snap.position.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
          renderOrder={3}
        >
          <ringGeometry args={[2.2, 3.2, 32]} />
          <meshBasicMaterial color={snap.kind === "free" ? "#ffffff" : "#facc15"} depthTest={false} transparent opacity={0.9} />
        </mesh>
      )}
      {snap && draft && draft.length > 0 && (
        <Html position={[snap.position.x, groundAt(snap.position.x, snap.position.z) + 6, snap.position.z]} center zIndexRange={[6, 0]}>
          <div className="road-measure" data-testid="road-measure">
            {Math.round(preview.length)} m{preview.bridge ? " · puente" : ""}
            {snap.kind !== "free" ? " · conecta" : ""}
          </div>
        </Html>
      )}
    </group>
  );
};

/** A node of the selected road: drag to move it, together with any road joined at that node. */
const NodeHandle: React.FC<{ road: Road; node: RoadNode; y: number; selected: boolean }> = ({ road, node, y, selected }) => {
  const drag = useRef<{ start: ScreenPoint; started: boolean } | null>(null);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  const end = React.useCallback(() => {
    if (!drag.current) return;
    const store = useProjectStore.getState();
    const editor = useEditorStore.getState();
    if (drag.current.started) {
      store.commitTransaction();
      editor.setIsDragging(false);
    }
    editor.setIsOrbitLocked(false);
    drag.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener("pointerup", end);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("blur", end);
    };
  }, [end]);

  return (
    <mesh
      position={[node.position.x, y + 1.5, node.position.z]}
      onPointerDown={(e: ThreeEvent<PointerEvent>) => {
        const editor = useEditorStore.getState();
        if (e.button !== 0 || editor.activeTool !== "select" || isImmersive(editor.viewMode) || !editor.editMode) return;
        e.stopPropagation();
        editor.setSelection({ kind: "roadNode", roadId: road.id, nodeId: node.id });
        editor.setIsOrbitLocked(true);
        (e.target as unknown as { setPointerCapture: (id: number) => void }).setPointerCapture(e.pointerId);
        plane.constant = -y;
        drag.current = { start: { x: e.clientX, y: e.clientY }, started: false };
      }}
      onPointerMove={(e: ThreeEvent<PointerEvent>) => {
        const current = drag.current;
        if (!current) return;
        e.stopPropagation();
        if (!current.started) {
          if (!exceedsDragThreshold(current.start, { x: e.clientX, y: e.clientY })) return;
          current.started = true;
          useProjectStore.getState().beginTransaction();
          useEditorStore.getState().setIsDragging(true);
        }
        if (e.ray.intersectPlane(plane, hit)) {
          useProjectStore.getState().dispatch(moveRoadNode, road.id, node.id, { x: hit.x, z: hit.z });
        }
      }}
    >
      <sphereGeometry args={[selected ? 2.4 : 1.9, 16, 10]} />
      <meshBasicMaterial color={selected ? "#f59e0b" : "#ffffff"} />
    </mesh>
  );
};

/** The selected road, highlighted, with its nodes and a "+" in the middle of each segment to add one. */
const RoadSelection: React.FC = () => {
  const selection = useEditorStore((s) => s.selection);
  const editMode = useEditorStore((s) => s.editMode);
  const roads = useProjectStore((s) => s.project.roads);
  const groundAt = useWorldStore((s) => s.groundAt);
  const streets = useWorldStore((s) => s.streets);
  const decks = useBridgeDecks();
  const roadId = selection?.kind === "road" ? selection.id : selection?.kind === "roadNode" ? selection.roadId : null;
  const road = roadId ? roads.find((r) => r.id === roadId) : undefined;
  if (!road) return null;

  const heightOf = (n: RoadNode) => (road.bridge ? decks.get(n.id) : undefined)
    ?? streets?.profileHeightAt(road.id, n.position.x, n.position.z)
    ?? groundAt(n.position.x, n.position.z);
  return (
    <group name="road-selection">
      <RoadOverlay road={road} decks={decks} groundAt={groundAt} color={COLORS.selected} opacity={0.55} />
      {/* Node handles and the "+" that inserts a node only exist while editing. */}
      {editMode && road.nodes.map((n) => (
        <NodeHandle key={n.id} road={road} node={n} y={heightOf(n)} selected={selection?.kind === "roadNode" && selection.nodeId === n.id} />
      ))}
      {editMode && road.nodes.slice(1).map((n, i) => {
        const a = road.nodes[i];
        const mid = { x: (a.position.x + n.position.x) / 2, z: (a.position.z + n.position.z) / 2 };
        const y = (heightOf(a) + heightOf(n)) / 2;
        return (
          <mesh
            key={`mid-${n.id}`}
            position={[mid.x, y + 1.5, mid.z]}
            onPointerDown={(e: ThreeEvent<PointerEvent>) => {
              const editor = useEditorStore.getState();
              if (e.button !== 0 || editor.activeTool !== "select") return;
              e.stopPropagation();
              const id = generateNodeId();
              useProjectStore.getState().dispatch(insertRoadNode, road.id, i, { id, position: mid });
              editor.setSelection({ kind: "roadNode", roadId: road.id, nodeId: id });
            }}
          >
            <sphereGeometry args={[1.2, 12, 8]} />
            <meshBasicMaterial color="#94a3b8" />
          </mesh>
        );
      })}
    </group>
  );
};

const DemolishHighlight: React.FC = () => {
  const hoverRoadId = useEditorStore((s) => s.hoverRoadId);
  const activeTool = useEditorStore((s) => s.activeTool);
  const roads = useProjectStore((s) => s.project.roads);
  const groundAt = useWorldStore((s) => s.groundAt);
  const decks = useBridgeDecks();
  const road = activeTool === "demolish" && hoverRoadId ? roads.find((r) => r.id === hoverRoadId) : undefined;
  if (!road) return null;
  return <RoadOverlay road={road} decks={decks} groundAt={groundAt} color={COLORS.demolish} opacity={0.7} />;
};

export const RoadEditing: React.FC = () => {
  const activeTool = useEditorStore((s) => s.activeTool);
  const viewMode = useEditorStore((s) => s.viewMode);
  if (isImmersive(viewMode)) return null;
  return (
    <>
      {activeTool === "createRoad" && <RoadDraftPreview />}
      <RoadSelection />
      <DemolishHighlight />
    </>
  );
};
