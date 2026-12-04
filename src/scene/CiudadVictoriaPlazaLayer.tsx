import { useEffect, useState } from "react";
import { degToRad } from "../domain/math";
import { CIUDAD_VICTORIA_PLAZA } from "../domain/world/zones";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { disposeBuildingModel, loadBundledBuildingModel } from "./modelLoader";

const plaza = CIUDAD_VICTORIA_PLAZA;
type PlazaModel = Awaited<ReturnType<typeof loadBundledBuildingModel>>;

export function CiudadVictoriaPlazaLayer() {
  const exists = useProjectStore((state) => state.project.areas.some(({ id }) => id === plaza.areaId));
  const groundAt = useWorldStore((state) => state.groundAt);
  const [model, setModel] = useState<PlazaModel>();

  useEffect(() => {
    if (!exists) return;
    const controller = new AbortController();
    let loaded: PlazaModel | undefined;
    void loadBundledBuildingModel(import.meta.env.BASE_URL + plaza.modelUrl, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) {
          disposeBuildingModel(result.object);
          return;
        }
        loaded = result;
        setModel(result);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) console.warn("Se conserva el pavimento de Ciudad Victoria.", error);
      });
    return () => {
      controller.abort();
      if (loaded) disposeBuildingModel(loaded.object);
      setModel(undefined);
    };
  }, [exists]);

  if (!exists || !model) return null;
  const { x, z } = plaza.position;
  const y = groundAt(x, z) - plaza.lowerTerraceM + 0.05;
  return (
    <group name="ciudad-victoria-plaza" position={[x, y, z]} rotation={[0, degToRad(plaza.rotationDeg), 0]}>
      <group scale={model.size.toArray()}>
        <primitive object={model.object} />
      </group>
    </group>
  );
}
