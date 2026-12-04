import { test, expect, type Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

const EVIDENCE_DIR = path.resolve(process.cwd(), ".cache/viaduct-visual");

async function holdKey(page: Page, code: string, ms: number, withShift = false) {
  if (withShift) await page.keyboard.down("ShiftLeft");
  await page.keyboard.down(code);
  await page.waitForTimeout(ms);
  await page.keyboard.up(code);
  if (withShift) await page.keyboard.up("ShiftLeft");
  await page.waitForTimeout(150);
}

async function zoomForCapture(page: Page, steps: number) {
  await page.evaluate(async (scale) => {
    const fiberUrl = performance.getEntriesByType("resource")
      .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
    if (!fiberUrl) throw new Error("Cannot find the live scene");
    const { _roots } = await import(/* @vite-ignore */ fiberUrl);
    const { camera, controls } = _roots.get(document.querySelector("canvas")).store.getState();
    camera.position.lerp(controls.target, 1 - scale);
    controls.update();
  }, 0.95 ** steps);
}

async function dragLook(page: Page, fromX: number, fromY: number, toX: number, toY: number) {
  await page.mouse.move(fromX, fromY);
  await page.mouse.down({ button: "left" });
  await page.mouse.move(toX, toY, { steps: 12 });
  await page.mouse.up({ button: "left" });
  await page.waitForTimeout(250);
}

test.describe("AG-VIADUCTO-1 — Validación del viaducto, accesos, cruce peatonal y edición", () => {
  test.setTimeout(300000);

  test("1. regresión Chromium en / -> Herramientas -> Lugares -> Viaducto, capturas de accesos, recorrido a pie desde ambos lados y diagnóstico del corredor", async ({ browser }) => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    // 1. Entrada ordinaria en / y navegación a Herramientas -> Lugares -> Viaducto
    await page.goto("/");
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 90000 });
    await page.waitForSelector("canvas");

    if ((await page.getByTestId("toolbox").count()) === 0) {
      await page.getByTestId("toolbox-toggle").click();
    }

    const viaductoBtn = page.getByTestId("place-viaducto");
    await expect(viaductoBtn).toBeVisible();
    await viaductoBtn.click();
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "01-viaducto-lugar-overview.png") });

    // Acercamiento en 3D libre al tablero principal del viaducto (doble calzada, separador blanco de carriles, fascia y tirantes)
    await zoomForCapture(page, 24);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "02-viaducto-tablero-calle.png") });

    await page.getByRole("button", { name: "Caminar", exact: true }).click();
    await expect.poll(() => page.evaluate(async () => {
      const fiberUrl = performance.getEntriesByType("resource")
        .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
      if (!fiberUrl) return null;
      const { _roots } = await import(/* @vite-ignore */ fiberUrl);
      const camera = _roots.get(document.querySelector("canvas"))?.store.getState().camera;
      return camera?.fov === 70 ? camera.position.y : null;
    }), { timeout: 15000 }).toBeCloseTo(-0.05, 0);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "10-viaducto-caminar-desde-lugares.png") });
    await page.getByRole("button", { name: "3D libre", exact: true }).click();

    // 2. Desplazamiento hacia el sur por el eje del viaducto hasta la bifurcación de la rampa (road_osm_76650395) y cruce peatonal (road_osm_552000965)
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().goToPlace(836, -104);
    });
    await page.waitForTimeout(2200);
    await zoomForCapture(page, 28);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "05-rampa-salida-y-cruce-peatonal.png") });

    // 3. Acceso Pereira — Avenida del Ferrocarril (road_osm_540462275, road_osm_540455173) y ramales Megabús (road_osm_540455170, road_osm_540455184)
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().goToPlace(805, 28);
    });
    await page.waitForTimeout(2200);
    await zoomForCapture(page, 28);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "03-acceso-pereira-ferrocarril.png") });

    // 4. Recorrido a pie (Caminar) entrando al puente desde el lado Pereira (x=812.11, z=19.65)
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().goToPlace(812.11, 19.65);
    });
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Caminar" }).click();
    await page.waitForTimeout(600);
    // Primero capturar a nivel de calle el talud artificial (+68.3%) del terreno acondicionado en el estribo Pereira
    await dragLook(page, 640, 360, 815, 355);
    await holdKey(page, "KeyW", 1200, false);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "03b-discontinuidad-terreno-acceso-pereira-calle.png") });

    // Reingresar en el estribo norte-sur (812.11, 19.65) y orientar mirada hacia el norte-noreste por el tablero del viaducto
    await page.getByRole("button", { name: "3D libre" }).click();
    await page.waitForTimeout(300);
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().goToPlace(812.11, 19.65);
    });
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Caminar" }).click();
    await page.waitForTimeout(600);
    await dragLook(page, 200, 360, 1058, 350);
    await holdKey(page, "KeyW", 1800, true);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "06a-caminar-desde-pereira-tablero.png") });

    // Salir a 3D libre y enfocar Acceso Dosquebradas — Avenida Simón Bolívar (road_osm_552002044, road_osm_552002046)
    await page.getByRole("button", { name: "3D libre" }).click();
    await page.waitForTimeout(400);
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().goToPlace(1012, -575);
    });
    await page.waitForTimeout(2200);
    await zoomForCapture(page, 28);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "04-acceso-dosquebradas-simon-bolivar.png") });

    // 5. Recorrido a pie (Caminar) entrando desde Dosquebradas / bifurcación (854.26, -126.55) hacia la rampa de salida road_osm_76650395 y cruce peatonal road_osm_552000965
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().goToPlace(854.26, -126.55);
    });
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: "Caminar" }).click();
    await page.waitForTimeout(600);
    // Orientar mirada por la rampa de salida road_osm_76650395 hacia el cruce road_osm_552000965 (yaw de 2.670 a 2.428 rad -> deltaX = +69 px)
    await dragLook(page, 640, 360, 709, 390);
    await holdKey(page, "KeyW", 900, false);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "06-recorrido-caminar-puente.png") });

    await page.getByRole("button", { name: "3D libre" }).click();
    expect(errors).toEqual([]);
    await context.close();
  });

  test("2. edición de nodo en acceso Avenida del Ferrocarril y restauración con Deshacer en contexto limpio", async ({ browser }) => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/");
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 90000 });
    await page.waitForSelector("canvas");

    if ((await page.getByTestId("toolbox").count()) === 0) {
      await page.getByTestId("toolbox-toggle").click();
    }

    // Enfocar acceso Pereira (Avenida del Ferrocarril road_osm_540462275, nodo node_540462275_0_1 en x=797.50, z=30.31)
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().goToPlace(800, 30);
      useEditorStore.getState().setEditMode(true);
      useEditorStore.getState().setSelection({
        kind: "roadNode",
        roadId: "road_osm_540462275",
        nodeId: "node_540462275_0_1",
      });
    });
    await page.waitForTimeout(2200);
    await zoomForCapture(page, 28);

    await expect(page.getByTestId("road-node-editor")).toBeVisible();
    await expect(page.getByTestId("road-node-id")).toContainText("node_540462275_0_1");

    const xInput = page.getByTestId("road-node-x");
    const zInput = page.getByTestId("road-node-z");
    const origX = await xInput.inputValue();
    const origZ = await zInput.inputValue();
    const shiftedX = String(Math.round(Number(origX)) - 18);

    // Captura ANTES de editar (misma cámara y viewport 1280x720)
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "07-edicion-nodo-acceso-antes.png") });

    // Editar coordenada X del nodo de acceso
    await xInput.fill("");
    await xInput.pressSequentially(shiftedX);
    await xInput.press("Enter");
    await expect(xInput).toHaveValue(shiftedX);
    await page.waitForTimeout(500);

    // Captura DURANTE la edición (el tramo vial se desplaza hacia el oeste regenerando su geometría)
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "08-edicion-nodo-acceso-editado.png") });

    // Deshacer con btn-undo y verificar restauración exacta de coordenadas y forma vial
    const undoBtn = page.getByTestId("btn-undo");
    await expect(undoBtn).toBeEnabled();
    await undoBtn.click();
    await page.waitForTimeout(500);

    await expect(xInput).toHaveValue(origX);
    await expect(zInput).toHaveValue(origZ);

    const restoredPos = await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/projectStore")) ?? "/src/state/projectStore.ts";
      const { useProjectStore } = await import(/* @vite-ignore */ url);
      const road = useProjectStore.getState().project.roads.find((r: { id: string }) => r.id === "road_osm_540462275");
      const node = road?.nodes.find((n: { id: string }) => n.id === "node_540462275_0_1");
      return node?.position;
    });
    expect(restoredPos?.x).toBeCloseTo(Number(origX), 1);
    expect(restoredPos?.z).toBeCloseTo(Number(origZ), 1);

    // Captura DESPUÉS de Deshacer (misma cámara y viewport 1280x720)
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "09-edicion-nodo-acceso-deshacer.png") });

    expect(errors).toEqual([]);
    await context.close();
  });
});
