import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { collisionDebugReport } from "../../domain/collision/debugView";
import { findLevelConflicts } from "../../domain/collision/graphLevels";
import { createRoadLevels } from "../../domain/collision/roadLevels";
import { createWalkableSurfaces } from "../../domain/collision/surfaces";
import { buildRoadGraph } from "../../domain/graph/roadGraph";
import { drawnPavementFor, useCollisionStore } from "../../state/collisionStore";
import { useEditorStore } from "../../state/editorStore";
import { useProjectStore } from "../../state/projectStore";
import { useWorldStore } from "../../state/worldStore";
import { useBridgeDecks, useRoadSurface, useSidewalkLayout } from "../RoadsLayer";

// Collision debug view (`?debug=collision`): what the movement code sees around the driven car, the
// walker or the camera focus. Rebuilt a few times a second, never mounted without the flag.

const REFRESH_S = 0.3;

function lineGeometry(positions: number[], colors: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

export const CollisionDebugLayer: React.FC = () => {
  const project = useProjectStore((s) => s.project);
  const groundAt = useWorldStore((s) => s.groundAt);
  const streets = useWorldStore((s) => s.streets);
  const decks = useBridgeDecks();
  const levelled = useRoadSurface();
  const sidewalks = useSidewalkLayout();
  const pavement = drawnPavementFor(useCollisionStore((s) => s.drawnRoads), project.roads);
  const surfaces = useMemo(() => createWalkableSurfaces({ roads: project.roads, decks, groundAt, streets, sidewalks, levelled, pavement }),
    [project.roads, decks, groundAt, streets, sidewalks, levelled, pavement]);
  const conflicts = useMemo(() => {
    const levels = createRoadLevels({ roads: project.roads, decks, groundAt, streets, levelled });
    return findLevelConflicts(buildRoadGraph(project), levels);
  }, [project, decks, groundAt, streets, levelled]);

  const lines = useMemo(() => new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.9 }), []);
  // Screen-sized markers: readable from the chase camera and from the aerial one alike.
  const dots = useMemo(() => new THREE.PointsMaterial({ vertexColors: true, size: 4, sizeAttenuation: false, depthTest: false, transparent: true, opacity: 0.85 }), []);
  const marks = useMemo(() => new THREE.PointsMaterial({ color: "#ff00ff", size: 9, sizeAttenuation: false, depthTest: false }), []);
  const contactMat = useMemo(() => new THREE.PointsMaterial({ color: "#ffee00", size: 12, sizeAttenuation: false, depthTest: false }), []);
  const group = useRef<THREE.Group>(null);
  const objects = useMemo(() => ({
    solids: new THREE.LineSegments(new THREE.BufferGeometry(), lines),
    edges: new THREE.LineSegments(new THREE.BufferGeometry(), lines),
    steps: new THREE.LineSegments(new THREE.BufferGeometry(), lines),
    normals: new THREE.LineSegments(new THREE.BufferGeometry(), lines),
    pins: new THREE.LineSegments(new THREE.BufferGeometry(), lines),
    surfaces: new THREE.Points(new THREE.BufferGeometry(), dots),
    overlaps: new THREE.Points(new THREE.BufferGeometry(), marks),
    contacts: new THREE.Points(new THREE.BufferGeometry(), contactMat),
  }), [lines, dots, marks, contactMat]);
  useEffect(() => {
    const all = Object.values(objects);
    all.forEach((o) => {
      o.renderOrder = 999;
      o.frustumCulled = false;
      o.raycast = () => undefined;
    });
    group.current?.add(...all);
    return () => {
      all.forEach((o) => o.geometry.dispose());
      [lines, dots, marks, contactMat].forEach((m) => m.dispose());
      useCollisionStore.getState().setDebug(null);
    };
  }, [objects, lines, dots, marks, contactMat]);

  const elapsed = useRef(REFRESH_S);
  useFrame(({ scene }, delta) => {
    const { probe, index } = useCollisionStore.getState();
    // Contacts every frame: they are the point of the view.
    if (probe) {
      const p: number[] = [], n: number[] = [], c: number[] = [];
      for (const contact of probe.contacts) {
        p.push(contact.x, probe.y + 0.6, contact.z);
        n.push(contact.x, probe.y + 0.6, contact.z, contact.x + contact.nx * 1.5, probe.y + 0.6, contact.z + contact.nz * 1.5);
        c.push(1, 1, 0, 1, 1, 0);
      }
      objects.contacts.geometry.dispose();
      objects.contacts.geometry = lineGeometry(p, p.map(() => 1));
      objects.normals.geometry.dispose();
      objects.normals.geometry = lineGeometry(n, c);
    }
    elapsed.current += delta;
    if (elapsed.current < REFRESH_S) return;
    elapsed.current = 0;
    const focus = probe ?? useEditorStore.getState().cameraFocus ?? { x: 0, z: 0 };
    const y = probe?.y ?? groundAt(focus.x, focus.z);
    const report = collisionDebugReport(index, surfaces, { x: focus.x, z: focus.z, y });
    const swap = (o: THREE.LineSegments | THREE.Points, g: THREE.BufferGeometry) => {
      o.geometry.dispose();
      o.geometry = g;
    };
    swap(objects.solids, lineGeometry(report.solids.positions, report.solids.colors));
    swap(objects.edges, lineGeometry(report.levelEdges.positions, report.levelEdges.colors));
    swap(objects.steps, lineGeometry(report.discontinuities.positions, report.discontinuities.colors));
    swap(objects.surfaces, lineGeometry(report.surfaces.positions, report.surfaces.colors));
    swap(objects.overlaps, lineGeometry(report.overlaps, report.overlaps.map(() => 1)));
    const pins: number[] = [], pinColors: number[] = [];
    for (const conflict of conflicts) {
      if (Math.hypot(conflict.position.x - focus.x, conflict.position.z - focus.z) > 400) continue;
      const low = Math.min(...conflict.heights.map((h) => h.y)), high = Math.max(...conflict.heights.map((h) => h.y));
      pins.push(conflict.position.x, low, conflict.position.z, conflict.position.x, high + 4, conflict.position.z);
      pinColors.push(1, 0, 1, 1, 0, 1);
    }
    swap(objects.pins, lineGeometry(pins, pinColors));
    let sectors: { visible: number; hidden: number } | undefined;
    scene.traverse((o) => {
      const stats = (o.userData.sectorStats as (() => { near: number; far: number; hidden: number }) | undefined)?.();
      if (!stats) return;
      sectors = { visible: (sectors?.visible ?? 0) + stats.near + stats.far, hidden: (sectors?.hidden ?? 0) + stats.hidden };
    });
    useCollisionStore.getState().setDebug({
      solids: report.counts.solids, discontinuities: report.counts.discontinuities, overlaps: report.counts.overlaps,
      graphConflicts: conflicts.length, sectors,
    });
  });

  return <group ref={group} name="collision-debug" />;
};
