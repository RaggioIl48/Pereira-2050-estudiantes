import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { CAR, DRIVE_CAMERAS, driveCameraPose, drivingStartNear, stepCarDetailed, type CarState } from "../domain/driving";
import type { Contact } from "../domain/collision/shapes";
import { drawnPavementFor, useCollisionStore } from "../state/collisionStore";
import { collisionDebugEnabled } from "./debug/collisionDebugFlag";
import { focusMoved } from "../domain/cameraViews";
import type { Road } from "../domain/types";
import { createWalkWorld } from "../domain/walk";
import { useDriveStore } from "../state/driveStore";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { useBridgeDecks, useRoadSurface, useSidewalkLayout } from "./RoadsLayer";
import { cameraClearance, createCameraSweep } from "./interaction/cameraCollision";
import { animateVehicle, DRIVE_VEHICLE, instantiateVehicle, releaseVehicle, type VehicleModelId } from "./vehicles/vehicleLibrary";
import { useVehicleTemplates } from "./vehicles/useVehicleTemplates";

const DRIVE_MODELS: readonly VehicleModelId[] = [DRIVE_VEHICLE];

// Free driving (4D). The car's body moves on the collision core: it stands on the walkable surfaces
// (decks, graded and levelled streets, sidewalks, terrain) by its step rules, and buildings, parapets,
// piers and structure assets stop it. C cycles the chase, cabin and aerial cameras.

const MAX_STEP_S = 0.05;
const noFloor = () => -Infinity;

function bridgeDeckHeight(
  roads: readonly Road[],
  decks: ReadonlyMap<string, number>,
  groundAt: (x: number, z: number) => number,
  roadId: string,
  point: { x: number; z: number }
): number | undefined {
  const road = roads.find((r) => r.id === roadId);
  if (!road) return undefined;
  let bestDist = Infinity;
  let bestY: number | undefined;
  for (let i = 1; i < road.nodes.length; i++) {
    const a = road.nodes[i - 1];
    const b = road.nodes[i];
    const dx = b.position.x - a.position.x;
    const dz = b.position.z - a.position.z;
    const lenSq = dx * dx + dz * dz;
    if (!lenSq) continue;
    const t = Math.max(0, Math.min(1, ((point.x - a.position.x) * dx + (point.z - a.position.z) * dz) / lenSq));
    const d = Math.hypot(point.x - (a.position.x + dx * t), point.z - (a.position.z + dz * t));
    if (d < bestDist) {
      bestDist = d;
      const deckA = decks.get(a.id) ?? groundAt(a.position.x, a.position.z);
      const deckB = decks.get(b.id) ?? groundAt(b.position.x, b.position.z);
      bestY = deckA + (deckB - deckA) * t;
    }
  }
  return bestY;
}

export const DriveView: React.FC = () => {
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const roads = useProjectStore((s) => s.project.roads);
  const groundAt = useWorldStore((s) => s.groundAt);
  const streets = useWorldStore((s) => s.streets);
  const sidewalks = useSidewalkLayout();
  const decks = useBridgeDecks();
  const levelled = useRoadSurface();
  // Solids come from the live obstacle index (CollisionSync); surfaces from the same layouts drawn.
  const obstacles = useCollisionStore((s) => s.index);
  const pavement = drawnPavementFor(useCollisionStore((s) => s.drawnRoads), roads);
  const world = useMemo(() => createWalkWorld([], roads, decks, groundAt, streets ?? undefined, sidewalks ?? undefined, levelled, { obstacles, pavement }),
    [roads, decks, groundAt, streets, sidewalks, levelled, obstacles, pavement]);
  const debug = useMemo(() => collisionDebugEnabled(), []);
  // The compact car of the Gemini library; the procedural prototype until it loads or if it fails.
  const templates = useVehicleTemplates(DRIVE_MODELS);
  const vehicle = useMemo(() => instantiateVehicle(DRIVE_VEHICLE, templates.get(DRIVE_VEHICLE)), [templates]);
  const model = vehicle.object;
  useEffect(() => () => {
    releaseVehicle(vehicle);
  }, [vehicle]);

  const car = useRef<CarState | null>(null);
  if (!car.current) {
    // Opens on the street nearest to where the previous camera was looking, heading along it.
    const focus = useEditorStore.getState().cameraFocus ?? { x: 0, z: 0 };
    const start = drivingStartNear(roads, focus) ?? { ...focus, heading: 0 };
    const bridgeY =
      start.bridge && start.roadId
        ? (world.deckStart(start, start.roadId)?.y ?? bridgeDeckHeight(roads, decks, groundAt, start.roadId, start))
        : undefined;
    const referenceY =
      bridgeY ??
      streets?.heightAt(start.x, start.z) ??
      levelled?.heightAt(start.x, start.z) ??
      groundAt(start.x, start.z);
    car.current = {
      x: start.x,
      z: start.z,
      heading: start.heading,
      speed: 0,
      y: world.surfaceHeight(start.x, start.z, referenceY),
    };
  }
  // A model swapped in when the library loads starts where the car is, never a frame at the origin.
  useLayoutEffect(() => {
    const state = car.current!;
    model.position.set(state.x, state.y, state.z);
    model.rotation.y = state.heading;
  }, [model]);
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const typing = (e: KeyboardEvent) => ["input", "textarea", "select"].includes((e.target as HTMLElement)?.tagName?.toLowerCase());
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "KeyC" && !e.repeat) {
        const { camera: mode, setCamera } = useDriveStore.getState();
        setCamera(DRIVE_CAMERAS[(DRIVE_CAMERAS.indexOf(mode) + 1) % DRIVE_CAMERAS.length]);
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
      keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  const look = useRef(new THREE.Vector3());
  const desired = useMemo(() => new THREE.Vector3(), []);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const carAnchor = useMemo(() => new THREE.Vector3(), []);
  const cameraSweep = useMemo(createCameraSweep, []);
  const cameraReady = useRef(false);
  const elapsed = useRef(0);
  useEffect(() => () => {
    if (debug) useCollisionStore.getState().setProbe(null);
  }, [debug]);
  useFrame(({ camera }, rawDelta) => {
    if (camera !== cameraRef.current) return;
    const pressed = keys.current;
    const throttle = Number(pressed.has("KeyW") || pressed.has("ArrowUp")) - Number(pressed.has("KeyS") || pressed.has("ArrowDown"));
    const steer = Number(pressed.has("KeyA") || pressed.has("ArrowLeft")) - Number(pressed.has("KeyD") || pressed.has("ArrowRight"));
    let state = car.current!;
    const contacts: Contact[] = [];
    let substeps = 0;
    // Real time even on slow frames: up to 0.25 s per frame, in control steps of 0.05 s; the body
    // splits each one into collision substeps (src/domain/collision/body.ts).
    for (let left = Math.min(rawDelta, 0.25); left > 1e-6; left -= MAX_STEP_S) {
      const step = stepCarDetailed(state, { throttle, steer, brake: pressed.has("Space") }, Math.min(MAX_STEP_S, left), world);
      state = step.state;
      substeps += step.move.substeps;
      if (debug) contacts.push(...step.move.contacts);
    }
    // Wheels roll with the distance driven (backwards in reverse); the front ones turn with the steering.
    const driven = Math.hypot(state.x - car.current!.x, state.z - car.current!.z) * Math.sign(state.speed);
    animateVehicle(vehicle, driven, steer * CAR.maxSteerRad);
    car.current = state;
    // The drawn car stands exactly where its body does: no easing that would hide a step.
    model.position.set(state.x, state.y, state.z);
    if (debug) useCollisionStore.getState().setProbe({ x: state.x, z: state.z, y: state.y, heading: state.heading, contacts, support: state.support, substeps });
    model.rotation.y = state.heading;
    const mode = useDriveStore.getState().camera;
    model.visible = mode !== "cabin";
    const pose = driveCameraPose(state, mode);
    const ease = cameraReady.current && mode !== "cabin" ? Math.min(1, rawDelta * 6) : 1;
    desired.set(...pose.position);
    if (mode !== "cabin") {
      desired.lerp(camera.position, 1 - ease);
      carAnchor.set(state.x, state.y + 1.6, state.z);
      const radius = cameraClearance(camera.near, camera.fov, camera.aspect);
      // The car can be on an underpass whose pavement is below the surrounding terrain.
      const floor = carAnchor.y > groundAt(state.x, state.z) + radius ? groundAt : noFloor;
      cameraSweep.move(carAnchor, desired, radius, obstacles, floor, false);
      desired.copy(carAnchor);
    }
    camera.position.copy(desired);
    look.current.lerp(lookTarget.set(...pose.target), ease);
    camera.lookAt(look.current);
    cameraReady.current = true;
    elapsed.current += rawDelta;
    if (elapsed.current > 0.2) {
      elapsed.current = 0;
      useDriveStore.getState().report(Math.round(Math.abs(state.speed) * 3.6), { x: state.x, z: state.z });
      // The next camera opens where the car is.
      if (focusMoved(useEditorStore.getState().cameraFocus, state)) useEditorStore.getState().setCameraFocus({ x: state.x, z: state.z });
    }
  }, -0.5);

  return (
    <>
      <PerspectiveCamera ref={cameraRef} makeDefault fov={65} near={0.1} far={6000} />
      <primitive object={model} name="drive-car" dispose={null} />
    </>
  );
};

