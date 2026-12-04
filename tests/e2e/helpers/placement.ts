import type { Page } from "@playwright/test";

export type ScreenSpot = { x: number; y: number };

export async function readBuildingCount(page: Page): Promise<number> {
  const text = (await page.getByTestId("outliner").textContent()) ?? "";
  return Number(text.match(/Elementos \((\d+)\)/)![1]);
}

/** A grid of screen spots around the middle of the canvas, scanned from the centre outwards. */
export async function spotsAroundCentre(page: Page): Promise<ScreenSpot[]> {
  const box = (await page.locator("canvas").boundingBox())!;
  const spots: ScreenSpot[] = [];
  for (let fy = 0.28; fy <= 0.72; fy += 0.03) {
    for (let fx = 0.3; fx <= 0.72; fx += 0.03) spots.push({ x: box.x + box.width * fx, y: box.y + box.height * fy });
  }
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  return spots.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
}

/**
 * Places one building with the building tool already active. The city is dense, so a fixed spot can be
 * taken. The ghost shows a hint when a spot is taken, so spots are only clicked when the ghost is clear.
 */
export async function placeOneBuilding(
  page: Page,
  spots: ScreenSpot[],
  avoid: ScreenSpot[] = [],
  minGapPx = 60
): Promise<ScreenSpot> {
  const before = await readBuildingCount(page);
  for (const spot of spots) {
    if (avoid.some((p) => Math.hypot(spot.x - p.x, spot.y - p.y) < minGapPx)) continue;
    await page.mouse.move(spot.x, spot.y);
    await page.waitForTimeout(120);
    if ((await page.getByTestId("ghost-overlap-hint").count()) > 0) continue;
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(250);
    if ((await readBuildingCount(page)) === before + 1) return spot;
  }
  throw new Error("No quedó ningún sitio libre para colocar un edificio");
}
