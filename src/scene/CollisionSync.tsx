import { useEffect, useRef, useState } from "react";
import { syncCityObstacles, type CitySyncState } from "../domain/collision/cityObstacles";
import { loadLaRebecaColliders, type LaRebecaColliders } from "../domain/collision/laRebecaColliders";
import {
  loadParqueArboledaColliders,
  type ParqueArboledaColliders,
} from "../domain/collision/parqueArboledaColliders";
import { loadUtpAccessColliders, type UtpAccessColliders } from "../domain/collision/utpAccessColliders";
import { loadStructureColliders, type StructureColliderSet } from "../domain/collision/structureColliders";
import { useCollisionStore } from "../state/collisionStore";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { useBridgeDecks } from "./RoadsLayer";

const NO_JUNCTIONS: readonly never[] = [];

/**
 * Keeps the obstacle index in step with the project: a demolished, moved or re-heighted building
 * replaces only its own obstacles; bridges follow road edits; the dataset's structure assets join
 * when their colliders load. Mounted whatever layers, sectors or levels of detail are drawn, so
 * hiding geometry never removes a solid.
 */
export function CollisionSync(): null {
  const buildings = useProjectStore((s) => s.project.buildings);
  const roads = useProjectStore((s) => s.project.roads);
  const junctions = useProjectStore((s) => s.project.junctions);
  const datasetId = useProjectStore((s) => s.project.metadata.datasetId);
  const groundAt = useWorldStore((s) => s.groundAt);
  const decks = useBridgeDecks();
  const [structures, setStructures] = useState<StructureColliderSet | null>(null);
  const [laRebeca, setLaRebeca] = useState<LaRebecaColliders | null>(null);
  const [parqueArboleda, setParqueArboleda] = useState<ParqueArboledaColliders | null>(null);
  const [utpAccess, setUtpAccess] = useState<UtpAccessColliders | null>(null);
  const state = useRef<CitySyncState>();

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    setStructures(null);
    setLaRebeca(null);
    setParqueArboleda(null);
    setUtpAccess(null);
    loadStructureColliders(datasetId)
      .then((set) => {
        if (!cancelled) setStructures(set);
      })
      .catch((error: unknown) => console.warn("Sin colisiones de las estructuras del sector.", error));
    if (datasetId === "pereira-ampliada") {
      void loadLaRebecaColliders(controller.signal)
        .then((data) => {
          if (!cancelled) setLaRebeca(data);
        })
        .catch((error: unknown) => {
          if (!cancelled) console.warn("Sin colisiones de La Rebeca.", error);
        });
      void loadParqueArboledaColliders(controller.signal)
        .then((data) => {
          if (!cancelled) setParqueArboleda(data);
        })
        .catch((error: unknown) => {
          if (!cancelled) console.warn("Sin colisiones de Parque Arboleda.", error);
        });
      void loadUtpAccessColliders(controller.signal)
        .then((data) => {
          if (!cancelled) setUtpAccess(data);
        })
        .catch((error: unknown) => {
          if (!cancelled) console.warn("Sin colisiones de UTP Acceso.", error);
        });
    }
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [datasetId]);

  useEffect(() => {
    const { index, synced } = useCollisionStore.getState();
    const isExpanded = datasetId === "pereira-ampliada";
    const zone = isExpanded ? laRebeca : null;
    const arboleda = isExpanded ? parqueArboleda : null;
    const utp = isExpanded ? utpAccess : null;
    const result = syncCityObstacles(index, {
      buildings, roads, junctions: junctions ?? NO_JUNCTIONS, decks, groundAt,
      structures: isExpanded ? structures : null, laRebeca: zone, parqueArboleda: arboleda, utpAccess: utp,
    }, state.current);
    state.current = result.state;
    const surfaces = [
      ...(zone?.manifest.walkableSurfaces ?? []),
      ...(arboleda?.manifest.walkableSurfaces ?? []),
      ...(utp?.manifest.walkableSurfaces ?? []),
    ];
    synced(result.report, surfaces.length > 0 ? surfaces : undefined);
  }, [buildings, roads, junctions, decks, groundAt, structures, laRebeca, parqueArboleda, utpAccess, datasetId]);

  return null;
}
