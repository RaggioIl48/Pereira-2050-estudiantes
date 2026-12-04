import { test, expect } from "@playwright/test";

test("one complete city opens at the root with Matecaña and no version selector", async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByTestId("attribution")).toBeVisible({timeout:90000});
  if (await page.getByTestId("toolbox").count() === 0) await page.getByTestId("toolbox-toggle").click();
  await expect(page.getByTestId("city-info")).toContainText("Pereira · ciudad completa");
  await expect(page.getByTestId("map-btn-center")).toHaveCount(0);
  await expect(page.getByTestId("map-btn-expanded")).toHaveCount(0);
  for (const id of ["plaza","cuba","pinares","providencia","airport"]) {
    await expect(page.getByTestId(`place-${id}`)).toBeVisible();
  }
  await page.getByTestId("place-airport").click();
  await page.getByTestId("toolbox-toggle").click();
  await page.screenshot({path:test.info().outputPath("matecana.png")});
  expect(errors).toEqual([]);
});
