import { expect, test } from "@playwright/test";

test.use({ deviceScaleFactor: 2 });

test("pans 3D libre with WASD and keeps both landmarks in the walking scene", async ({ page }, info) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/");
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
  await page.getByTestId("toolbox-toggle").click();
  const orbit = page.getByRole("button", { name: "3D libre", exact: true });
  await expect(orbit).toHaveAttribute("aria-pressed", "true");
  const label = page.getByTestId("map-label-plaza");
  const before = (await label.boundingBox())!;
  await page.keyboard.down("d");
  try {
    await expect.poll(async () => Math.abs(((await label.boundingBox())?.x ?? before.x) - before.x)).toBeGreaterThan(18);
  } finally { await page.keyboard.up("d"); }
  const after = (await label.boundingBox())!;
  await page.getByTestId("outliner-search").focus();
  await page.keyboard.down("w");
  try { await page.waitForTimeout(300); } finally { await page.keyboard.up("w"); }
  expect(Math.abs((await label.boundingBox())!.x - after.x)).toBeLessThan(3);
  expect(Math.abs((await label.boundingBox())!.y - after.y)).toBeLessThan(3);
  await expect(orbit).toHaveAttribute("aria-pressed", "true");

  const pixelRatio = await page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => canvas.width / canvas.clientWidth);
  expect(pixelRatio).toBeCloseTo(1.5, 1);
  await page.getByTestId("place-plaza").click();
  await page.getByRole("button", { name: "Caminar", exact: true }).click();
  await expect(page.getByTestId("walk-hint")).toBeVisible();
  await expect(label).toHaveCount(0);
  await page.getByTestId("toolbox-toggle").click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: info.outputPath("plaza-landmarks.png"), scale: "css" });
  expect(errors).toEqual([]);
});
