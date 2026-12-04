import { Junction, Road, RoadNode } from "../types";

// The shipped OSM node order is the travel direction for these two-lane, one-way sections.
const PEREIRA_TO_DOSQUEBRADAS = "road_osm_74584164";
const DOSQUEBRADAS_SPAN = "road_osm_215306322";
const PEREIRA_SPAN = "road_osm_686518809";
const MAIN_WAYS = new Set([PEREIRA_TO_DOSQUEBRADAS, DOSQUEBRADAS_SPAN, PEREIRA_SPAN]);
const TWO_LANE_WAYS = new Set([
  ...MAIN_WAYS, "road_osm_76650395", "road_osm_1057225863", "road_osm_1057225864",
  "road_osm_540462275", "road_osm_540455173", "road_osm_552002044", "road_osm_552002046",
]);

export const isMainViaductWay = (road: Road) => road.bridge === true && MAIN_WAYS.has(road.id);
export const VIADUCT_WALKWAY = "road_osm_695507493";
const BUS_WAYS = new Set(["road_osm_540455170", "road_osm_540455184"]);

/** Pilot metadata from the local OSM snapshot. Direction follows the stored node order. */
export function viaductTraffic(road: Road): {
  oneWay: "forward"; lanes?: number; access?: "no"; bus?: "yes"; psv?: "yes";
} | undefined {
  if (road.type === "peatonal") return undefined;
  if (BUS_WAYS.has(road.id)) return { oneWay: "forward", access: "no", bus: "yes", psv: "yes" };
  if (TWO_LANE_WAYS.has(road.id)) return { oneWay: "forward", lanes: 2 };
}

function stations(nodes: readonly RoadNode[]): number[] {
  const result = [0];
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1].position;
    const b = nodes[i].position;
    result.push(result[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
  }
  return result;
}

function fitProfile(decks: Map<string, number>, nodes: readonly RoadNode[], start: number, end: number) {
  const along = stations(nodes);
  const length = along[along.length - 1];
  if (length > 0) nodes.forEach((node, i) => decks.set(node.id, start + (end - start) * along[i] / length));
}

function connection(junctions: readonly Junction[], roadId: string, otherId: string): string | undefined {
  const junction = junctions.find((j) => j.members.some((m) => m.roadId === roadId)
    && j.members.some((m) => m.roadId === otherId));
  return junction?.members.find((m) => m.roadId === roadId)?.nodeId;
}

/** The branch descends independently; its lower abutment cannot pull down the main span. */
export function alignViaductDecks(roads: readonly Road[], junctions: readonly Junction[], decks: Map<string, number>) {
  const bridge = (id: string) => roads.find((r) => r.id === id && r.bridge && r.nodes.length >= 2);
  const outbound = bridge(PEREIRA_TO_DOSQUEBRADAS)?.nodes;
  const north = bridge(DOSQUEBRADAS_SPAN)?.nodes;
  const south = bridge(PEREIRA_SPAN)?.nodes;
  if (!outbound || !north || !south) return;
  const last = (nodes: readonly RoadNode[]) => nodes[nodes.length - 1];
  const fork = junctions.find((j) => j.members.some((m) => m.nodeId === last(north).id)
    && j.members.some((m) => m.nodeId === south[0].id));
  if (!fork) return;

  const elevation = (node: RoadNode) => decks.get(node.id)!;
  const northLength = lastStation(north);
  const length = northLength + lastStation(south);
  if (length === 0) return;
  const profile = new Map<string, number>();
  const start = elevation(north[0]);
  const end = elevation(last(south));
  const split = start + (end - start) * northLength / length;
  fitProfile(profile, outbound, elevation(outbound[0]), elevation(last(outbound)));
  fitProfile(profile, north, start, split);
  fitProfile(profile, south, split, end);

  const exit = bridge("road_osm_76650395");
  if (exit && fork.members.some((m) => m.nodeId === exit.nodes[0].id)) {
    fitProfile(profile, exit.nodes, split, elevation(last(exit.nodes)));
  }

  const outer = bridge(VIADUCT_WALKWAY)?.nodes;
  if (outer) fitProfile(profile, outer, elevation(outer[0]), elevation(last(outer)));
  const inner = bridge("road_osm_552000964");
  const cross = bridge("road_osm_552000965");
  const link = bridge("road_osm_1057225861");
  const walkAccess = bridge("road_osm_695507494");
  if (exit && inner && cross && link && walkAccess) {
    const rampNode = connection(junctions, exit.id, cross.id);
    const height = rampNode === undefined ? undefined : profile.get(rampNode);
    const bend = inner.nodes.findIndex((n) => n.id === "node_552000964_0_1");
    const innerJoin = connection(junctions, inner.id, link.id);
    const join = inner.nodes.findIndex((n) => n.id === innerJoin);
    if (height !== undefined && bend > 0 && join > bend && join < inner.nodes.length - 1
      && connection(junctions, walkAccess.id, cross.id) === last(walkAccess.nodes).id
      && connection(junctions, link.id, cross.id) !== undefined) {
      const blend = Math.max(-0.25, Math.min(0.25, (height - split) * 0.1));
      fitProfile(profile, inner.nodes.slice(0, bend + 1), elevation(inner.nodes[0]), split + blend);
      fitProfile(profile, inner.nodes.slice(bend, join + 1), split + blend, height);
      fitProfile(profile, inner.nodes.slice(join), height, elevation(last(inner.nodes)));
      fitProfile(profile, cross.nodes, height, height);
      fitProfile(profile, link.nodes, height, height);
      fitProfile(profile, walkAccess.nodes, elevation(walkAccess.nodes[0]), height);
    }
  }

  // If an editor connects another road here, retain the generic solution at incompatible junctions.
  for (const { members } of junctions) {
    for (const { nodeId } of members) {
      const height = profile.get(nodeId);
      if (height === undefined || Math.abs(height - decks.get(nodeId)!) < 0.001) continue;
      for (const other of members) {
        const previous = decks.get(other.nodeId);
        if (previous === undefined) return;
        const next = profile.get(other.nodeId) ?? previous;
        if (Math.abs(height - next) > Math.abs(decks.get(nodeId)! - previous) + 0.001) return;
      }
    }
  }
  for (const [id, height] of profile) decks.set(id, height);
}

function lastStation(nodes: readonly RoadNode[]): number {
  const along = stations(nodes);
  return along[along.length - 1];
}
