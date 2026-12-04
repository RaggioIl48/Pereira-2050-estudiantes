import { test, expect } from "@playwright/test";

test("prototype overlay allows the toolbar to hide vehicles", async ({page}) => {
  await page.goto("/?demo");
  if (await page.getByTestId("toolbox").count()===0) await page.getByTestId("toolbox-toggle").click();
  const button=page.getByRole("button",{name:"Ver vehículos de prueba"});
  await button.click();
  await expect(page.getByTestId("badge-car")).toBeVisible();
  await button.click({timeout:3000});
  await expect(page.getByTestId("vehicle-preview-presentation")).toHaveCount(0);
});

test("Antigravity work is accessible inside the main city without another URL or save", async ({page}) => {
  test.setTimeout(240000);
  const errors:string[]=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.goto("/");
  await expect(page.getByTestId("attribution")).toBeVisible({timeout:90000});
  if (await page.getByTestId("toolbox").count()===0) await page.getByTestId("toolbox-toggle").click();
  await expect(page.getByTestId("city-info")).toContainText("ciudad completa");
  const original=page.url();
  const button=page.getByRole("button",{name:"Ver vehículos de prueba"});
  await button.click();
  await expect(page.getByTestId("badge-car")).toBeVisible();
  await expect(page.getByTestId("badge-urban-bus")).toContainText("Prototipo");
  await expect(page.getByTestId("badge-articulated-bus")).toContainText("Megabús");
  expect(page.url()).toBe(original);
  await page.screenshot({path:test.info().outputPath("integrated-vehicles.png")});
  await button.click();
  await expect(page.getByTestId("vehicle-preview-presentation")).toHaveCount(0);
  for(const id of ["viaducto","providencia"]) {
    await page.getByTestId(`place-${id}`).click();
    await page.screenshot({path:test.info().outputPath(`${id}-roads.png`)});
  }
  expect(errors).toEqual([]);
});
