import { useEffect, useMemo } from "react";
import { Float32BufferAttribute, PlaneGeometry } from "three";
import type { GroundFn } from "../domain/terrain";
import { VILLA_ITALIA_APPROACH } from "../domain/world/arboledaPinaresSector";
import { useProjectStore } from "../state/projectStore";
import { useWorldStore } from "../state/worldStore";
import { stylePlazaPaving } from "./geometry/plazaBolivar/plazaMaterials";

export function buildVillaItaliaApproach(groundAt: GroundFn) {
  const [nearWest, nearEast, farEast, farWest] = VILLA_ITALIA_APPROACH;
  const paving = new PlaneGeometry(1, 1, 32, 14);
  const position = paving.getAttribute("position");
  // Sample across the apron so the paving follows the triangles of the uneven ground.
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) + 0.5;
    const v = 0.5 - position.getY(i);
    const x = nearWest.x + (nearEast.x - nearWest.x) * u;
    const nearZ = nearWest.z + (nearEast.z - nearWest.z) * u;
    const farZ = farWest.z + (farEast.z - farWest.z) * u;
    const z = nearZ + (farZ - nearZ) * v;
    position.setXYZ(i, x, groundAt(x, z) + 0.08, z);
  }
  paving.setAttribute("pavingStyle", new Float32BufferAttribute(new Float32Array(position.count), 1));
  paving.computeVertexNormals();
  return paving;
}

export function ArboledaPinaresLayer() {
  const inPereira = useProjectStore((state) => state.project.metadata.datasetId === "pereira-ampliada");
  const groundAt = useWorldStore((state) => state.groundAt);
  const paving = useMemo(() => inPereira ? buildVillaItaliaApproach(groundAt) : null,
    [groundAt, inPereira]);
  useEffect(() => () => paving?.dispose(), [paving]);
  if (!paving) return null;

  return (
    <mesh geometry={paving} name="villa-italia-approach" raycast={() => null} receiveShadow>
      <meshStandardMaterial onBeforeCompile={stylePlazaPaving} roughness={0.91} />
    </mesh>
  );
}
