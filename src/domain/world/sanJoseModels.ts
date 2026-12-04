import placements from "./sanJose.models.json";
import type { ZoneLandmark } from "./zones";

/**
 * A San José sector model on its editable building. The numbers come from
 * `art/zones/san-jose/build_san_jose_kit.py`: models are authored world-aligned, so with the
 * default data they keep their own size, and their base reaches down the slope by `baseDropM`.
 */
export function sanJoseLandmark(buildingId: keyof typeof placements): ZoneLandmark {
  const { slug, referenceWidth, referenceDepth, referenceHeight, offset, baseDropM } = placements[buildingId];
  return {
    buildingId,
    modelUrl: `models/zones/san-jose/${slug}.glb`,
    model: { referenceWidth, referenceDepth, referenceHeight, rotationDeg: 0, offset, baseDropM, swapFootprintAxes: true },
  };
}
