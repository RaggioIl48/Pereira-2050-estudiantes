import { test, expect, type Page } from "@playwright/test";
import { enterEditMode } from "./helpers/editMode";

async function city(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 90000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
  await enterEditMode(page);
  await expect(page.getByTestId("world-error")).toHaveCount(0);
  if (await page.getByTestId("toolbox").count() === 0) await page.getByTestId("toolbox-toggle").click();
}
async function cathedral(page: Page) {
  await page.getByTestId("outliner-search").fill("Pobreza");
  await page.getByTestId("outliner-item-bld_osm_w384169521").click();
  return page.getByTestId("input-height");
}
async function saved(page: Page, database: string) {
  return page.evaluate((name) => new Promise<string | null>((resolve,reject) => {
    const open = indexedDB.open(name,1);
    open.onupgradeneeded = () => open.result.createObjectStore("keyvalue");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const read = db.transaction("keyvalue").objectStore("keyvalue").get("autosave.v1");
      read.onsuccess = () => { resolve(read.result ?? null); db.close(); };
      read.onerror = () => { reject(read.error); db.close(); };
    };
  }), database);
}

test("the unified city shares saves across old URLs and preserves the legacy center archive", async ({page}) => {
  test.setTimeout(300000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => dialog.accept());
  await city(page,"/");
  await page.evaluate(() => new Promise<void>((resolve,reject) => {
    const open=indexedDB.open("pereira3d",1);
    open.onupgradeneeded=()=>open.result.createObjectStore("keyvalue");
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const tx=open.result.transaction("keyvalue","readwrite");
      tx.objectStore("keyvalue").put('{"legacy":"preserve this backup"}',"autosave.v1");
      tx.oncomplete=()=>{open.result.close();resolve();};
    };
  }));
  let height = await cathedral(page);
  await height.fill("35"); await height.press("Enter");
  await expect.poll(async () => (await saved(page,"pereira3d-expanded"))?.includes('"height":35'), {timeout:15000}).toBe(true);
  const original = await saved(page,"pereira3d");

  await city(page,"/?map=expanded");
  await page.getByTestId("outliner-search").fill("bld_osm_w1570940079");
  const target = page.getByTestId("outliner-item-bld_osm_w1570940079");
  await target.click();
  await page.getByTestId("btn-delete").click();
  await expect(target).toHaveCount(0);
  await page.getByTestId("btn-undo").click();
  await expect(target).toHaveCount(1);
  height = await cathedral(page);
  await expect(height).toHaveValue("35");
  for (const id of ["providencia","lorena","cuba","pinares","alamos","alfonso-lopez"]) {
    await expect(page.getByTestId(`place-${id}`)).toBeVisible();
    await page.getByTestId(`place-${id}`).click();
  }
  await page.getByTestId("place-providencia").click();
  await height.fill("45"); await height.press("Enter");
  await expect.poll(async () => (await saved(page,"pereira3d-expanded"))?.includes('"height":45'), {timeout:15000}).toBe(true);
  await city(page,"/?map=expanded");
  await expect(await cathedral(page)).toHaveValue("45");
  await page.getByTestId("place-providencia").click();
  await page.screenshot({path:test.info().outputPath("providencia-expanded.png")});
  expect(await saved(page,"pereira3d")).toBe(original);

  // Historical center URLs are aliases for the same city and save.
  await city(page,"/?map=center");
  await expect(await cathedral(page)).toHaveValue("45");
  const downloadPromise=page.waitForEvent("download");
  await page.getByRole("button",{name:/respaldo del centro anterior/i}).click();
  const download=await downloadPromise;
  const {readFileSync}=await import("node:fs");
  expect(readFileSync((await download.path())!,"utf8")).toBe(original);

  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded" }),
    page.getByTestId("btn-restore").click(),
  ]);
  await expect(page.getByTestId("attribution")).toBeVisible({timeout:90000});
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
  await enterEditMode(page);
  if (await page.getByTestId("toolbox").count() === 0) await page.getByTestId("toolbox-toggle").click();
  await expect(await cathedral(page)).toHaveValue("25");
  expect(await saved(page,"pereira3d-expanded")).toBeNull();
  expect(await saved(page,"pereira3d")).toBe(original);
  // The restored alias is already the canonical city; no redundant sixth load.
  expect(errors).toEqual([]);
});
