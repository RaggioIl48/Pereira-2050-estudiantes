import { Junction, Road, Vec2 } from "../types";
import { GroundFn } from "../terrain";
import { ROAD_SURFACE_OFFSET_M } from "./roadMesh";
import { alignViaductDecks, isMainViaductWay, viaductTraffic } from "./viaduct";
import { applyGobernacionBridgeClearances } from "../world/gobernacionTerrain";

const SUPPORT_SPACING_M = 40;
const MIN_CLEARANCE_M = 4;

// Muñoz et al. (2010), p. 286, figure 1: 440 m stayed section, 210.9 m main span,
// 55 m pylons above the deck, 72 stays total, 11.1 m typical longitudinal spacing.
// See docs/evidence/G1/VIADUCTO-2/REFERENCIAS.md for the estimated symmetric distribution.
const CENTRAL_SPAN_M = 210.9;
const STAYED_SECTION_M = 440;
const PYLON_ABOVE_DECK_M = 55;
const STAYS_PER_EDGE_AND_DIRECTION = 9;
const CABLE_SPACING_M = 11.1;
const CABLE_END_SETBACK_M = 7;
const PYLON_FAN_DROP_M = 16;
export const PYLON_LEG_OFFSET_M = 13;
export const PYLON_CROWN_OFFSET_M = 1.8;
export const PYLON_FOOT_OFFSET_M = 2.6;

interface Link {
  to: string;
  length: number;
}

/**
 * Deck height of every bridge node. Ground under a bridge says nothing about its deck, so heights are
 * interpolated from the abutments: the ends of the structure, or where it meets an ordinary road.
 */
export function computeBridgeDecks(
  roads: readonly Road[],
  junctions: readonly Junction[],
  groundAt: GroundFn,
  /** Pavement height of the approach street at abutments (roadSurface.approachHeights). Without it,
   *  abutments sit on the ground as before. The calibrated main viaduct always keeps its own anchors. */
  approaches?: ReadonlyMap<string, number>
): Map<string, number> {
  const bridgeRoads = roads.filter((r) => r.bridge);
  const bridgeRoadIds = new Set(bridgeRoads.map((r) => r.id));
  const mainViaduct = new Set(bridgeRoads.filter(isMainViaductWay).map((r) => r.id));
  const pavedApproaches = new Set(roads.filter((r) => !r.bridge && viaductTraffic(r)?.lanes === 2).map((r) => r.id));
  const pavementAnchors = new Set<string>();
  const positions = new Map<string, Vec2>();
  const links = new Map<string, Link[]>();
  const link = (a: string, b: string, length: number) => {
    links.get(a)!.push({ to: b, length });
    links.get(b)!.push({ to: a, length });
  };

  for (const road of bridgeRoads) {
    for (const node of road.nodes) {
      positions.set(node.id, node.position);
      if (!links.has(node.id)) links.set(node.id, []);
    }
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1];
      const b = road.nodes[i];
      link(a.id, b.id, Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z));
    }
  }

  const abutments = new Set<string>();
  for (const junction of junctions) {
    const onBridge = junction.members.filter((m) => bridgeRoadIds.has(m.roadId));
    const touchesRoad = onBridge.length < junction.members.length;
    for (let i = 1; i < onBridge.length; i++) link(onBridge[0].nodeId, onBridge[i].nodeId, 0);
    if (touchesRoad) onBridge.forEach((m) => abutments.add(m.nodeId));
    if (junction.members.some((m) => pavedApproaches.has(m.roadId))) {
      // At the mapped approach contacts, join the rendered pavement instead of the bare grid.
      for (const m of onBridge) {
        if (mainViaduct.has(m.roadId)) pavementAnchors.add(m.nodeId);
      }
    }
  }
  for (const [id, nodeLinks] of links) {
    if (nodeLinks.length === 1) abutments.add(id);
  }

  const groundOf = (id: string) => {
    const p = positions.get(id)!;
    return groundAt(p.x, p.z);
  };

  const weight = new Map<string, number>();
  const sum = new Map<string, number>();
  const exact = new Map<string, number>();
  const mainViaductNodes = new Set(bridgeRoads.filter((r) => mainViaduct.has(r.id)).flatMap((r) => r.nodes.map((n) => n.id)));
  for (const abutment of abutments) {
    const approach = mainViaductNodes.has(abutment) ? undefined : approaches?.get(abutment);
    const height = approach ?? groundOf(abutment) + (pavementAnchors.has(abutment) ? ROAD_SURFACE_OFFSET_M : 0);
    const distances = shortestPaths(abutment, links);
    for (const [id, d] of distances) {
      if (d === 0) {
        if (!exact.has(id)) exact.set(id, height);
        continue;
      }
      const w = 1 / (d * d);
      weight.set(id, (weight.get(id) ?? 0) + w);
      sum.set(id, (sum.get(id) ?? 0) + w * height);
    }
  }

  const decks = new Map<string, number>();
  for (const id of positions.keys()) {
    const ground = groundOf(id);
    const value = exact.get(id) ?? (weight.has(id) ? sum.get(id)! / weight.get(id)! : ground);
    decks.set(id, Math.max(value, ground));
  }
  alignViaductDecks(bridgeRoads, junctions, decks);
  applyGobernacionBridgeClearances(bridgeRoads, junctions, groundAt, decks, approaches);
  return decks;
}

function shortestPaths(start: string, links: Map<string, Link[]>): Map<string, number> {
  const distances = new Map<string, number>([[start, 0]]);
  const queue = [start];
  while (queue.length > 0) {
    let best = 0;
    for (let i = 1; i < queue.length; i++) {
      if (distances.get(queue[i])! < distances.get(queue[best])!) best = i;
    }
    const current = queue.splice(best, 1)[0];
    const base = distances.get(current)!;
    for (const { to, length } of links.get(current) ?? []) {
      const next = base + length;
      if (next < (distances.get(to) ?? Infinity)) {
        distances.set(to, next);
        queue.push(to);
      }
    }
  }
  return distances;
}

export interface BridgeColumn {
  x: number;
  z: number;
  top: number;
  bottom: number;
}

export function bridgeSupports(
  roads: readonly Road[],
  decks: ReadonlyMap<string, number>,
  groundAt: GroundFn
): BridgeColumn[] {
  const columns: BridgeColumn[] = [];
  for (const road of roads) {
    if (!road.bridge || road.type === "peatonal") continue;
    let carried = 0;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1];
      const b = road.nodes[i];
      const length = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
      const deckA = decks.get(a.id) ?? 0;
      const deckB = decks.get(b.id) ?? 0;
      let along = SUPPORT_SPACING_M - carried;
      while (along < length) {
        const t = along / length;
        const x = a.position.x + (b.position.x - a.position.x) * t;
        const z = a.position.z + (b.position.z - a.position.z) * t;
        const top = deckA + (deckB - deckA) * t;
        const bottom = groundAt(x, z);
        if (top - bottom > MIN_CLEARANCE_M) columns.push({ x, z, top, bottom });
        along += SUPPORT_SPACING_M;
      }
      carried = (carried + length) % SUPPORT_SPACING_M;
    }
  }
  return columns;
}

export interface Pylon {
  x: number;
  z: number;
  /** Direction of the viaduct, in radians around the vertical axis. */
  angle: number;
  bottom: number;
  deck: number;
  top: number;
}

export interface Cable {
  from: [number, number, number];
  to: [number, number, number];
}

/** Pylons and stays of the viaduct, placed around the middle of its main carriageways. */
export function viaductStructure(
  mainRoads: readonly Road[],
  decks: ReadonlyMap<string, number>,
  groundAt: GroundFn
): { pylons: Pylon[]; cables: Cable[] } {
  const nodes = mainRoads.flatMap((r) => r.nodes);
  if (nodes.length < 2) return { pylons: [], cables: [] };

  const cx = nodes.reduce((s, n) => s + n.position.x, 0) / nodes.length;
  const cz = nodes.reduce((s, n) => s + n.position.z, 0) / nodes.length;
  let xx = 0;
  let xz = 0;
  let zz = 0;
  for (const n of nodes) {
    const dx = n.position.x - cx;
    const dz = n.position.z - cz;
    xx += dx * dx;
    xz += dx * dz;
    zz += dz * dz;
  }
  const angle = 0.5 * Math.atan2(2 * xz, xx - zz);
  const ux = Math.cos(angle);
  const uz = Math.sin(angle);
  const across = (lateral: number) => ({ x: -uz * lateral, z: ux * lateral });

  const station = (p: Vec2) => (p.x - cx) * ux + (p.z - cz) * uz;
  const stations = nodes.map((n) => station(n.position));
  const middle = (Math.min(...stations) + Math.max(...stations)) / 2;
  const pointAt = (s: number) => ({ x: cx + ux * s, z: cz + uz * s });
  const edgeAt = (s: number, side: number) => {
    let edge: { lateral: number; deck: number } | undefined;
    for (const road of mainRoads) {
      for (let i = 1; i < road.nodes.length; i++) {
        const a = road.nodes[i - 1], b = road.nodes[i];
        const run = station(b.position) - station(a.position);
        const length = Math.hypot(b.position.x - a.position.x, b.position.z - a.position.z);
        if (Math.abs(run) < length / 2 || length === 0) continue;
        const t = (s - station(a.position)) / run;
        if (t < 0 || t > 1) continue;
        const x = a.position.x + (b.position.x - a.position.x) * t;
        const z = a.position.z + (b.position.z - a.position.z) * t;
        const lateral = (z - cz) * ux - (x - cx) * uz + side * road.width * length / (2 * Math.abs(run));
        const ya = decks.get(a.id) ?? groundAt(a.position.x, a.position.z);
        const yb = decks.get(b.id) ?? groundAt(b.position.x, b.position.z);
        if (!edge || side * lateral > side * edge.lateral) edge = { lateral, deck: ya + (yb - ya) * t };
      }
    }
    return edge;
  };

  const pylons: Pylon[] = [];
  const cables: Cable[] = [];
  const sideSpan = (STAYED_SECTION_M - CENTRAL_SPAN_M) / 2;
  for (const direction of [-1, 1]) {
    const s = middle + (direction * CENTRAL_SPAN_M) / 2;
    const { x, z } = pointAt(s);
    const left = edgeAt(s, -1), right = edgeAt(s, 1);
    if (!left || !right) continue;
    const deck = (left.deck + right.deck) / 2;
    const top = deck + PYLON_ABOVE_DECK_M;
    pylons.push({ x, z, angle, bottom: Math.min(groundAt(x, z), deck), deck, top });

    for (const side of [-1, 1]) {
      const reach = side === direction ? sideSpan : CENTRAL_SPAN_M / 2;
      const lastOffset = reach - CABLE_END_SETBACK_M;
      const firstOffset = lastOffset - (STAYS_PER_EDGE_AND_DIRECTION - 1) * CABLE_SPACING_M;
      for (let index = 0; index < STAYS_PER_EDGE_AND_DIRECTION; index++) {
        const offset = firstOffset + index * CABLE_SPACING_M;
        const target = s + side * offset;
        const end = pointAt(target);
        // Semi-fan: the longest stays anchor at the top of the pylon, the shortest lower down.
        const anchor = top - 2 - (1 - offset / reach) * PYLON_FAN_DROP_M;
        for (const edgeSide of [-1, 1]) {
          const edge = edgeAt(target, edgeSide);
          if (!edge) continue;
          const upper = (anchor - deck) / (top - deck);
          const shift = across(edgeSide * (PYLON_LEG_OFFSET_M + (PYLON_CROWN_OFFSET_M - PYLON_LEG_OFFSET_M) * upper));
          const attachment = across(edge.lateral);
          cables.push({
            from: [x + shift.x, anchor, z + shift.z],
            to: [end.x + attachment.x, edge.deck, end.z + attachment.z],
          });
        }
      }
    }
  }
  return { pylons, cables };
}
