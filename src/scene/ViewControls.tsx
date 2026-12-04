import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { MapControls, OrbitControls, OrthographicCamera, PerspectiveCamera } from "@react-three/drei";
import { raycastTerrain } from "../domain/terrain";
import { focusMoved, orbitPoseFor, streetStartNear, TOP_FOCUS_ZOOM, yawToward } from "../domain/cameraViews";
import { createWalkWorld, WalkWorld } from "../domain/walk";
import { WALKER_BODY, type BodyState } from "../domain/collision/body";
import { drawnPavementFor, useCollisionStore } from "../state/collisionStore";
import { collisionDebugEnabled } from "./debug/collisionDebugFlag";
import { VIADUCT_WALKWAY } from "../domain/geometry/viaduct";
import { getWorldBounds } from "../domain/bounds";
import { listPlaces, plazaPlace, URBAN_ELEMENTS_PREVIEW } from "../domain/world/places";
import { useEditorStore } from "../state/editorStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { useBridgeDecks, useRoadSurface, useSidewalkLayout } from "./RoadsLayer";
import { exceedsDragThreshold, ScreenPoint } from "./interaction/dragThreshold";
import { orbitPan } from "./interaction/orbitPan";
import { cameraClearance, cameraSurfaceVersion, createCameraSweep, ORBIT_NEAR_M } from "./interaction/cameraCollision";
import { DriveView } from "./DriveView";

const EYE_HEIGHT_M = 1.7;
const WALK_SPEED_M_S = 6;
const RUN_SPEED_M_S = 18;
const GLIDE_SPEED_M_S = 14;
const LOOK_SENSITIVITY = 0.0035;
const MAX_PITCH = 1.3;
const ARRIVAL_DISTANCE_M = 0.5;
const CAMERA_OFFSET = new THREE.Vector3(-170, 210, 300);
const CAMERA_EASE = 4;

interface ControlsLike {
  target: THREE.Vector3;
  update: () => void;
}

/** Eases the controls and the camera to a requested place. */
function useFlyTo(keepHeight: boolean) {
  const request = useEditorStore((s) => s.placeRequest);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const flight = useRef<THREE.Vector3 | null>(null);
  const groundAt = useWorldStore((s) => s.groundAt);
  const showVehicles = useEditorStore(s => s.showVehiclePreview);
  const showUrbanElements = useEditorStore((s) => s.showUrbanElementsPreview);
  // A request made before this view opened was for the previous view: it must not fire again.
  const handledNonce = useRef(request?.nonce);

  useEffect(() => {
    const urbanPreview = showUrbanElements && request?.placeId === URBAN_ELEMENTS_PREVIEW.id;
    const vehiclePreview = showVehicles && request?.x === 35 && request.z === 35;
    if (request && (vehiclePreview || urbanPreview) && controls && !keepHeight) {
      // Frame the metre-scale prototypes rather than leaving them tiny in a city overview.
      const target = new THREE.Vector3(request.x, groundAt(request.x, request.z), request.z);
      controls.target.copy(target);
      camera.position.copy(target).addScaledVector(CAMERA_OFFSET, urbanPreview ? 0.16 : 0.12);
      controls.update();
      handledNonce.current = request.nonce;
      flight.current = null;
      return;
    }
    if (!request || request.nonce === handledNonce.current) return;
    handledNonce.current = request.nonce;
    flight.current = new THREE.Vector3(request.x, groundAt(request.x, request.z), request.z);
  }, [request, groundAt, showVehicles, showUrbanElements, controls, camera, keepHeight]);

  useFrame((_, delta) => {
    if (!flight.current || !controls) return;
    const t = 1 - Math.exp(-CAMERA_EASE * delta);
    if (keepHeight) {
      // Moves camera and target together, so that a top view stays exactly vertical.
      const shift = flight.current.clone().sub(controls.target).multiplyScalar(t);
      shift.y = 0;
      controls.target.add(shift);
      camera.position.add(shift);
      if (Math.hypot(flight.current.x - controls.target.x, flight.current.z - controls.target.z) < 1) {
        flight.current = null;
      }
      controls.update();
      return;
    }
    controls.target.lerp(flight.current, t);
    camera.position.lerp(controls.target.clone().add(CAMERA_OFFSET), t);
    controls.update();
    if (controls.target.distanceTo(flight.current) < 1) flight.current = null;
  }, -0.75);
  return flight;
}

const ORBIT_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight"]);

function useOrbitPan(flight: React.MutableRefObject<THREE.Vector3 | null>) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const bounds = useProjectStore((s) => s.project.metadata.bounds);
  const worldBounds = useMemo(() => getWorldBounds(useProjectStore.getState().project), [bounds]);
  const keys = useRef(new Set<string>());

  useEffect(() => {
    const pressed = keys.current;
    const clear = () => pressed.clear();
    const editing = (target: EventTarget | null) => target instanceof Element &&
      target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])") !== null;
    const keydown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || editing(event.target)) {
        clear();
        return;
      }
      if (ORBIT_KEYS.has(event.code)) pressed.add(event.code);
    };
    const keyup = (event: KeyboardEvent) => pressed.delete(event.code);
    const focus = (event: FocusEvent) => { if (editing(event.target)) clear(); };
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", clear);
    document.addEventListener("focusin", focus);
    document.addEventListener("visibilitychange", clear);
    return () => {
      clear();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", clear);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("visibilitychange", clear);
    };
  }, []);

  useFrame((_, delta) => {
    const editor = useEditorStore.getState();
    if (!controls || editor.isDragging || editor.isOrbitLocked) return;
    const pressed = keys.current;
    const forward = Number(pressed.has("KeyW")) - Number(pressed.has("KeyS"));
    const strafe = Number(pressed.has("KeyD")) - Number(pressed.has("KeyA"));
    if (!forward && !strafe) return;
    flight.current = null;
    const speed = THREE.MathUtils.clamp(camera.position.distanceTo(controls.target) * 0.65, 18, 420);
    const boost = pressed.has("ShiftLeft") || pressed.has("ShiftRight") ? 2.5 : 1;
    const shift = orbitPan(camera.position, controls.target, forward, strafe, speed * boost * Math.min(delta, 0.05), worldBounds);
    camera.position.x += shift.x;
    camera.position.z += shift.z;
    controls.target.x += shift.x;
    controls.target.z += shift.z;
    controls.update();
  }, -0.75);
}

/** Publishes the point a view looks at as the shared camera focus, twice a second at most (4A). */
function useReportFocus(read: () => { x: number; z: number } | null) {
  const elapsed = useRef(0);
  useFrame((_, delta) => {
    elapsed.current += delta;
    if (elapsed.current < 0.5) return;
    elapsed.current = 0;
    const next = read();
    if (next && focusMoved(useEditorStore.getState().cameraFocus, next)) useEditorStore.getState().setCameraFocus(next);
  });
}

/** Target of the active orbit or map controls. */
function useControlsFocus() {
  const controls = useThree((s) => s.controls) as unknown as { target?: THREE.Vector3 } | null;
  useReportFocus(() => (controls?.target ? { x: controls.target.x, z: controls.target.z } : null));
}

function useOrbitClearance(cameraRef: React.RefObject<THREE.PerspectiveCamera>) {
  const sweep = useMemo(createCameraSweep, []);
  const accepted = useMemo(() => new THREE.Vector3(), []);
  const groundAt = useWorldStore((s) => s.groundAt);
  const roads = useProjectStore((s) => s.project.roads);
  const pavement = drawnPavementFor(useCollisionStore((s) => s.drawnRoads), roads);
  const floorAt = useMemo(() => (x: number, z: number, eyeY: number) => {
    const terrain = groundAt(x, z);
    if (eyeY > terrain + 3) return terrain;
    let floor = terrain;
    for (const y of pavement?.heightsAt(x, z) ?? []) {
      // Elevated decks have their own solids and remain passable below.
      if (y <= terrain + 2) floor = Math.max(floor, y);
    }
    return floor;
  }, [groundAt, pavement]);
  const last = useRef<{ radius: number; version: number; surfaces: number; floorAt: typeof floorAt }>();

  // Drei applies damping at -1. Apply clearance after fly-to and keyboard pan, before LOD and drawing.
  useFrame(({ camera, controls }) => {
    const orbit = controls as unknown as (ControlsLike & { object: THREE.Camera }) | null;
    if (camera !== cameraRef.current || orbit?.object !== camera) return;
    const radius = cameraClearance(camera.near, camera.fov, camera.aspect);
    const { index, version } = useCollisionStore.getState();
    const surfaces = cameraSurfaceVersion();
    const previous = last.current;
    if (previous?.radius === radius && previous.version === version && previous.surfaces === surfaces &&
      previous.floorAt === floorAt && accepted.distanceToSquared(camera.position) < 1e-8) return;
    if (!previous) accepted.copy(camera.position);
    sweep.move(accepted, camera.position, radius, index, floorAt);
    camera.position.copy(accepted);
    camera.lookAt(orbit.target);
    camera.updateMatrixWorld();
    last.current = { radius, version, surfaces, floorAt };
  }, -0.5);
}

const OrbitView: React.FC = () => {
  const isDragging = useEditorStore((s) => s.isDragging);
  const isOrbitLocked = useEditorStore((s) => s.isOrbitLocked);
  const status = useWorldStore((s) => s.status);
  const isWorld = status === "ready";
  const flight = useFlyTo(false);
  useOrbitPan(flight);
  useControlsFocus();
  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  useOrbitClearance(cameraRef);
  // Opens on the shared focus, framed obliquely; otherwise on the default city framing.
  const [pose] = useState(() => {
    const focus = useEditorStore.getState().cameraFocus;
    return focus && isWorld ? orbitPoseFor(focus, useWorldStore.getState().groundAt(focus.x, focus.z)) : undefined;
  });
  return (
    <>
      <PerspectiveCamera
        ref={cameraRef}
        makeDefault
        fov={45}
        near={ORBIT_NEAR_M}
        far={9000}
        position={pose?.position ?? (isWorld ? [-250, 420, 760] : [80, 90, 120])}
      />
      <OrbitControls
        makeDefault
        target={pose?.target ?? (isWorld ? [150, 0, -40] : [0, 0, 0])}
        enabled={!isDragging && !isOrbitLocked}
        minDistance={10}
        maxDistance={isWorld ? 3500 : 500}
        maxPolarAngle={Math.PI * 7 / 12}
      />
    </>
  );
};

const TopView: React.FC = () => {
  const isDragging = useEditorStore((s) => s.isDragging);
  const isOrbitLocked = useEditorStore((s) => s.isOrbitLocked);
  const project = useProjectStore((s) => s.project);
  const size = useThree((s) => s.size);
  useFlyTo(true);
  useControlsFocus();
  const { cx, cz, zoom } = useMemo(() => {
    const bounds = getWorldBounds(project);
    const whole = Math.min(size.width / (bounds.maxX - bounds.minX), size.height / (bounds.maxZ - bounds.minZ));
    // Opens on the shared focus at street-block scale; otherwise frames the whole city.
    const focus = useEditorStore.getState().cameraFocus;
    if (focus) return { cx: focus.x, cz: focus.z, zoom: Math.max(whole, TOP_FOCUS_ZOOM) };
    return { cx: (bounds.minX + bounds.maxX) / 2, cz: (bounds.minZ + bounds.maxZ) / 2, zoom: whole };
    // The initial framing is computed once: resizing must not undo the user's zoom.
  }, [project.metadata.bounds]);
  return (
    <>
      <OrthographicCamera makeDefault position={[cx, 2500, cz]} zoom={zoom} near={1} far={6000} />
      <MapControls
        makeDefault
        target={[cx, 0, cz]}
        enabled={!isDragging && !isOrbitLocked}
        enableRotate={false}
        screenSpacePanning={false}
        minPolarAngle={0}
        maxPolarAngle={0}
        minAzimuthAngle={0}
        maxAzimuthAngle={0}
      />
    </>
  );
};

function freeSpotNear(world: WalkWorld, x: number, z: number): { x: number; z: number } {
  for (let radius = 0; radius < 200; radius += 2) {
    for (let a = 0; a < 12; a++) {
      const px = x + radius * Math.cos((a / 12) * Math.PI * 2);
      const pz = z + radius * Math.sin((a / 12) * Math.PI * 2);
      if (!world.collides(px, pz)) return { x: px, z: pz };
    }
  }
  return { x, z };
}

/** First-person walk: click the ground to glide there, drag to look, WASD to move, Esc to leave. */
const WalkView: React.FC = () => {
  const camera = useThree((s) => s.camera);
  const domElement = useThree((s) => s.gl.domElement);
  const roads = useProjectStore((s) => s.project.roads);
  const areas = useProjectStore((s) => s.project.areas);
  const terrain = useWorldStore((s) => s.terrain);
  const groundAt = useWorldStore((s) => s.groundAt);
  const streets = useWorldStore((s) => s.streets);
  const sidewalks = useSidewalkLayout();
  const decks = useBridgeDecks();
  const request = useEditorStore((s) => s.placeRequest);

  const plaza = useMemo(() => plazaPlace(areas), [areas]);
  // Solids (buildings and the monument among them, parapets, structures) from the live obstacle index.
  const levelled = useRoadSurface();
  const obstacles = useCollisionStore((s) => s.index);
  const pavement = drawnPavementFor(useCollisionStore((s) => s.drawnRoads), roads);
  const platforms = useCollisionStore((s) => s.platforms);
  const world = useMemo(() => createWalkWorld([],
    roads, decks, groundAt, streets ?? undefined, sidewalks ?? undefined, levelled, { obstacles, pavement, platforms }),
  [roads, decks, groundAt, streets, sidewalks, levelled, obstacles, pavement, platforms]);
  const state = useRef({ x: 0, z: 0, y: 0, yaw: Math.PI * 0.85, pitch: -0.03 });
  const body = useRef<BodyState>({ x: 0, z: 0, y: 0, heading: 0 });
  const debug = useMemo(() => collisionDebugEnabled(), []);
  useEffect(() => () => {
    if (debug) useCollisionStore.getState().setProbe(null);
  }, [debug]);
  const destination = useRef<{ x: number; z: number } | null>(null);
  const keys = useRef(new Set<string>());
  const ring = useRef<THREE.Mesh>(null);

  // The request that was current when the walker appeared: only a newer one moves them.
  const openingRequest = useRef(request);
  useReportFocus(() => ({ x: state.current.x, z: state.current.z }));

  useEffect(() => {
    const deck = request?.placeId === "viaducto" ? world.deckStart(request, VIADUCT_WALKWAY) : undefined;
    if (deck) {
      state.current = { ...deck, pitch: -0.03 };
      body.current = { x: deck.x, z: deck.z, y: deck.y, heading: 0 };
      destination.current = null;
      return;
    }
    // Opening the walk view continues from where the previous camera was looking (4A).
    const focus = request === openingRequest.current ? useEditorStore.getState().cameraFocus : null;
    const atPlaza = !focus && plaza && (!request || Math.hypot(request.x - plaza.x, request.z - plaza.z) < 2);
    // From a focus, start on the nearest street rather than against a wall, looking at the focus.
    const street = focus ? streetStartNear(useProjectStore.getState().project.roads, focus) : undefined;
    const start = street ?? focus ?? (atPlaza ? { x: plaza!.x + 13, z: plaza!.z + 23 }
      : request ?? listPlaces(useProjectStore.getState().project)[0] ?? { x: 0, z: 0 });
    const spot = freeSpotNear(world, start.x, start.z);
    state.current.x = spot.x;
    state.current.z = spot.z;
    state.current.y = world.surfaceHeight(spot.x, spot.z, groundAt(spot.x, spot.z));
    body.current = { x: spot.x, z: spot.z, y: state.current.y, heading: 0 };
    if (focus && Math.hypot(focus.x - spot.x, focus.z - spot.z) > 3) {
      state.current.yaw = yawToward(spot, focus);
      state.current.pitch = 0.04;
    }
    if (atPlaza) {
      state.current.yaw = Math.atan2(spot.x - plaza.x, spot.z - plaza.z);
      state.current.pitch = 0.06;
    }
    destination.current = null;
    // Only a new place moves the walker; edits to the world must not teleport them.
  }, [request, plaza]);

  useEffect(() => {
    const raycaster = new THREE.Raycaster();
    const groundUnder = (clientX: number, clientY: number) => {
      if (!terrain) return null;
      const rect = domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const { origin, direction } = raycaster.ray;
      const start: [number, number, number] = [origin.x, origin.y, origin.z];
      const ray: [number, number, number] = [direction.x, direction.y, direction.z];
      const ground = raycastTerrain(terrain, start, ray, 600);
      return world.raycastDeck(start, ray, ground?.distance ?? 600) ?? ground;
    };

    let down: ScreenPoint | null = null;
    let last: ScreenPoint | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY };
      last = down;
      domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (last) {
        state.current.yaw -= (e.clientX - last.x) * LOOK_SENSITIVITY;
        state.current.pitch = Math.max(
          -MAX_PITCH,
          Math.min(MAX_PITCH, state.current.pitch - (e.clientY - last.y) * LOOK_SENSITIVITY)
        );
        last = { x: e.clientX, y: e.clientY };
        return;
      }
      const hit = groundUnder(e.clientX, e.clientY);
      if (ring.current) {
        const free = hit !== null && !world.collides(hit.point[0], hit.point[2], hit.point[1]);
        ring.current.visible = free;
        if (hit) ring.current.position.set(hit.point[0], hit.point[1] + 0.3, hit.point[2]);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (down && !exceedsDragThreshold(down, { x: e.clientX, y: e.clientY })) {
        const hit = groundUnder(e.clientX, e.clientY);
        if (hit && !world.collides(hit.point[0], hit.point[2], hit.point[1])) {
          destination.current = { x: hit.point[0], z: hit.point[2] };
        }
      }
      down = null;
      last = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag !== "input" && tag !== "textarea" && tag !== "select") keys.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code);
    const onBlur = () => keys.current.clear();

    domElement.addEventListener("pointerdown", onDown);
    domElement.addEventListener("pointermove", onMove);
    domElement.addEventListener("pointerup", onUp);
    domElement.addEventListener("pointercancel", onUp);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      domElement.removeEventListener("pointerdown", onDown);
      domElement.removeEventListener("pointermove", onMove);
      domElement.removeEventListener("pointerup", onUp);
      domElement.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [camera, domElement, terrain, world]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const s = state.current;
    const pressed = keys.current;
    const forward = Number(pressed.has("KeyW") || pressed.has("ArrowUp")) - Number(pressed.has("KeyS") || pressed.has("ArrowDown"));
    const strafe = Number(pressed.has("KeyD") || pressed.has("ArrowRight")) - Number(pressed.has("KeyA") || pressed.has("ArrowLeft"));
    let target: { x: number; z: number } | null = null;

    if (forward !== 0 || strafe !== 0) {
      destination.current = null;
      const speed = (pressed.has("ShiftLeft") || pressed.has("ShiftRight") ? RUN_SPEED_M_S : WALK_SPEED_M_S) * delta;
      const length = Math.hypot(forward, strafe);
      const sin = Math.sin(s.yaw);
      const cos = Math.cos(s.yaw);
      target = {
        x: s.x + ((-sin * forward + cos * strafe) / length) * speed,
        z: s.z + ((-cos * forward - sin * strafe) / length) * speed,
      };
    } else if (destination.current) {
      const dx = destination.current.x - s.x;
      const dz = destination.current.z - s.z;
      const distance = Math.hypot(dx, dz);
      if (distance < ARRIVAL_DISTANCE_M) destination.current = null;
      else {
        const stepLength = Math.min(distance, GLIDE_SPEED_M_S * delta);
        target = { x: s.x + (dx / distance) * stepLength, z: s.z + (dz / distance) * stepLength };
      }
    }

    // The walker's body: walls, parapets and structures stop it, kerbs and stairs are stepped up, a
    // deck edge without a parapet is a fall; it slides along whatever it meets.
    const moved = world.move(WALKER_BODY, body.current, target ? target.x - s.x : 0, target ? target.z - s.z : 0, delta);
    if (target && Math.hypot(moved.state.x - s.x, moved.state.z - s.z) < 1e-4) destination.current = null;
    body.current = { ...moved.state, heading: 0 };
    if (debug) {
      useCollisionStore.getState().setProbe({ x: moved.state.x, z: moved.state.z, y: moved.state.y, heading: s.yaw,
        contacts: moved.contacts, support: moved.state.support, substeps: moved.substeps });
    }
    s.x = moved.state.x;
    s.z = moved.state.z;
    s.y = moved.state.y;
    camera.position.set(s.x, s.y + EYE_HEIGHT_M, s.z);
    camera.rotation.set(s.pitch, s.yaw, 0, "YXZ");
  });

  return (
    <>
      <PerspectiveCamera makeDefault fov={70} near={0.1} far={4000} />
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false} raycast={() => null}>
        <ringGeometry args={[0.5, 0.75, 32]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.85} depthTest={false} />
      </mesh>
    </>
  );
};

export const ViewControls: React.FC = () => {
  const viewMode = useEditorStore((s) => s.viewMode);
  if (viewMode === "top") return <TopView />;
  if (viewMode === "walk") return <WalkView />;
  if (viewMode === "drive") return <DriveView />;
  return <OrbitView />;
};
