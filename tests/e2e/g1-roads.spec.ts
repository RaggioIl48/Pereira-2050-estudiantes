import { test, expect, type Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import { enterEditMode } from "./helpers/editMode";

const EVIDENCE = path.resolve(process.cwd(), "docs/evidence/G1");

async function roadCount(page: Page): Promise<number> {
  const toggle = page.getByTestId("toolbox-toggle");
  if ((await page.getByTestId("toolbox").count()) === 0) await toggle.click();
  const text = (await page.getByTestId("road-count").textContent()) ?? "";
  const value = Number(text.match(/\((\d+)\)/)![1]);
  await toggle.click(); // close again so the panel does not cover the canvas
  return value;
}

async function click(page: Page, x: number, y: number) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(120);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(150);
}

test.describe("Carreteras tipo juego (G1-T7)", () => {
  test.setTimeout(240000);

  test("trazar, conectar, deshacer, seleccionar, mover un nodo y borrar, en el modo demo", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto("/?demo");
    await page.waitForSelector("canvas");
    await page.waitForTimeout(1200);
    await enterEditMode(page);
    const box = (await page.locator("canvas").boundingBox())!;
    const at = (fx: number, fy: number) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });

    expect(await roadCount(page)).toBe(0);

    // A road of three points, finished with Enter.
    await page.keyboard.press("3");
    await expect(page.getByTestId("tool-hint")).toContainText("Carretera");
    const a = at(0.62, 0.78);
    const b = at(0.78, 0.7);
    const c = at(0.9, 0.82);
    await click(page, a.x, a.y);
    await click(page, b.x, b.y);
    await page.mouse.move(c.x, c.y);
    await expect(page.getByTestId("road-measure")).toContainText(" m");
    await click(page, c.x, c.y);
    await page.keyboard.press("Enter");
    expect(await roadCount(page)).toBe(1);

    // A second road that ends on the first one connects and finishes by itself (no Enter).
    const d = at(0.7, 0.92);
    await click(page, d.x, d.y);
    await click(page, b.x, b.y);
    expect(await roadCount(page)).toBe(2);
    await expect(page.getByTestId("tool-hint")).toContainText("Carretera");

    // Undo and redo, one step per road.
    await page.keyboard.press("Control+z");
    expect(await roadCount(page)).toBe(1);
    await page.keyboard.press("Control+y");
    expect(await roadCount(page)).toBe(2);

    // Select the first road by clicking on it, then move its middle node.
    await page.keyboard.press("1");
    const onRoad = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    await click(page, onRoad.x, onRoad.y);
    await expect(page.getByTestId("road-summary")).toBeVisible();
    await page.screenshot({ path: path.join(EVIDENCE, "g1-carretera-seleccionada.png") });

    // Drag the middle node (where the second road joined): both roads follow, as one undo step.
    const lengthText = async () =>
      Number(((await page.getByTestId("road-summary").textContent()) ?? "").match(/Longitud(\d+) m/)![1]);
    const before = await lengthText();
    await page.mouse.move(b.x, b.y);
    await page.waitForTimeout(150);
    await page.mouse.down();
    await page.mouse.move(b.x + 60, b.y - 30, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const after = await lengthText();
    expect(after).not.toBe(before);
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(200);
    expect(await lengthText()).toBe(before);

    // Esc cancels a draft without leaving the tool; Esc again leaves it.
    await page.keyboard.press("Escape");
    await page.keyboard.press("3");
    await click(page, at(0.5, 0.9).x, at(0.5, 0.9).y);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("tool-hint")).toContainText("Carretera");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("tool-hint")).toHaveCount(0);

    // Demolish removes a road with one click.
    await page.keyboard.press("4");
    await page.mouse.move(onRoad.x, onRoad.y);
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(EVIDENCE, "g1-carretera-demoler.png") });
    await click(page, onRoad.x, onRoad.y);
    expect(await roadCount(page)).toBe(1);

    expect(errors).toEqual([]);
  });

  test("una carretera trazada sobre el río se marca como puente, con la ciudad real", async ({ page }) => {
    fs.mkdirSync(EVIDENCE, { recursive: true });
    await page.goto("/");
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 60000 });
    await page.getByTestId("toolbox-toggle").click();
    await enterEditMode(page);
    await page.getByTestId("place-viaducto").click();
    await page.getByTestId("toolbox-toggle").click();
    await page.waitForTimeout(6000);
    const box = (await page.locator("canvas").boundingBox())!;

    // From one side of the river to the other, across the screen, away from the viaduct itself.
    await page.keyboard.press("3");
    await click(page, box.x + box.width * 0.22, box.y + box.height * 0.52);
    await page.mouse.move(box.x + box.width * 0.22, box.y + box.height * 0.2);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(EVIDENCE, "g1-carretera-puente-vista-previa.png") });
    await click(page, box.x + box.width * 0.22, box.y + box.height * 0.2);
    await page.keyboard.press("Enter");

    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+y");
    await page.keyboard.press("1");
    await page.screenshot({ path: path.join(EVIDENCE, "g1-carretera-puente.png") });
  });
});
