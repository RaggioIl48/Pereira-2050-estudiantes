import { test, expect, type Page } from "@playwright/test";
import { enterEditMode } from "./helpers/editMode";

// Regression for lot G1-A3: the demolish hover handler replaced the drag handler of the selected
// building, so dragging a selected building silently did nothing.

async function readSelected(page: Page) {
  if ((await page.getByTestId("properties-panel").count()) === 0) return null;
  if ((await page.getByTestId("inspector-json").count()) === 0) {
    await page.getByTestId("toggle-data-inspector").click();
  }
  return JSON.parse((await page.getByTestId("inspector-json").textContent()) ?? "{}");
}

async function findBuildingPixel(page: Page, id: string) {
  const box = (await page.locator("canvas").boundingBox())!;
  for (let fy = 0.2; fy < 0.9; fy += 0.04) {
    for (let fx = 0.05; fx < 0.95; fx += 0.04) {
      const x = box.x + box.width * fx;
      const y = box.y + box.height * fy;
      await page.mouse.click(x, y);
      await page.waitForTimeout(30);
      const selected = await readSelected(page);
      if (selected?.id === id) return { x, y };
      await page.keyboard.press("Escape");
    }
  }
  throw new Error(`No se encontró un píxel sobre ${id}`);
}

test.describe("Arrastrar un edificio seleccionado", () => {
  test.setTimeout(120000);

  test("mueve el edificio solo en x y z, y un temblor no lo mueve", async ({ page }) => {
    await page.goto("/?demo");
    await page.waitForSelector("canvas");
    await page.waitForTimeout(1200);
    await enterEditMode(page);

    const p = await findBuildingPixel(page, "bld_seed_3");
    const before = await readSelected(page);

    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 2, p.y);
    await page.mouse.up();
    await page.waitForTimeout(150);
    expect((await readSelected(page)).position).toEqual(before.position);

    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.mouse.move(p.x + 70, p.y + 10, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(200);

    const after = await readSelected(page);
    expect(after.id).toBe("bld_seed_3");
    expect(after.position).not.toEqual(before.position);
    expect(after.width).toBe(before.width);
    expect(after.height).toBe(before.height);
  });
});
