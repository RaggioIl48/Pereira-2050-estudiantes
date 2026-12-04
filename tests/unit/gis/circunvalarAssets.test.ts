import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ZONES } from "../../../src/domain/world/zones";

it("registers the delivered Capitol model on the editable OSM building with matching axes", () => {
  const manifest = JSON.parse(
    readFileSync("public/models/zones/circunvalar/manifest.json", "utf8")
  );
  const capitol = manifest.landmarks.find(
    ({ id }: { id: string }) => id === "edificio-capitol-circunvalar"
  );
  const zone = ZONES.find(({ id }) => id === "circunvalar-fundadores");
  expect(zone?.landmarks.find(({ buildingId }) => buildingId === capitol.buildingId)).toEqual({
    buildingId: capitol.buildingId,
    modelUrl: capitol.glbPath,
    model: { ...capitol.landmarkModelSpec, swapFootprintAxes: true },
  });
});
