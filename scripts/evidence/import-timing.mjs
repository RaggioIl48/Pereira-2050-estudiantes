// How long the page is busy after importing a whole-city project through the toolbox, and what it
// was doing: long tasks and CPU profile of the main thread. Diagnostic for g1-persistence.
// Run: node scripts/evidence/import-timing.mjs <port>
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "5213";
const browser = await chromium.launch({ args: ["--use-gl=angle", `--use-angle=${process.platform === "win32" ? "d3d11" : "swiftshader"}`] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`http://127.0.0.1:${port}/?quality=low`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("attribution").waitFor({ timeout: 180_000 });
  await page.waitForTimeout(8000);
  const text = await page.evaluate(async () => {
    const m = (n) => performance.getEntriesByType("resource").find((e) => e.name.includes(n))?.name;
    const { useProjectStore } = await import(m("/src/state/projectStore"));
    const { serializeProject } = await import("/src/persistence/serialize.ts");
    return serializeProject(useProjectStore.getState().project, new Date().toISOString());
  });
  const file = "test-results/import-timing.json";
  await writeFile(file, text);
  await page.evaluate(async () => {
    const url = performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes("/src/state/editorStore"));
    (await import(url)).useEditorStore.getState().setEditMode(true);
    const ui = performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes("/src/state/uiModeStore"));
    if (ui) (await import(ui)).useUiMode.getState().setMode("advanced");
  });
  await page.waitForTimeout(1500);
  if ((await page.getByTestId("toolbox").count()) === 0) await page.getByTestId("toolbox-toggle").click();
  const client = await page.context().newCDPSession(page);
  await client.send("Profiler.enable");
  await client.send("Profiler.start");
  const t0 = Date.now();
  const chooser = page.waitForEvent("filechooser");
  await page.getByTestId("btn-import").click();
  await (await chooser).setFiles(file);
  // Responsiveness: round trips to the main thread until one returns quickly twice in a row.
  let quick = 0, rounds = 0;
  while (quick < 2 && Date.now() - t0 < 600_000) {
    const s = Date.now();
    await page.evaluate(() => 0);
    quick = Date.now() - s < 200 ? quick + 1 : 0;
    rounds++;
    await page.waitForTimeout(250);
  }
  const busyMs = Date.now() - t0;
  const { profile } = await client.send("Profiler.stop");
  const self = new Map();
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => {
    const n = byId.get(id);
    const key = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").slice(-2).join("/")}:${n.callFrame.lineNumber}`;
    self.set(key, (self.get(key) ?? 0) + (dt[i] ?? 0) / 1000);
  });
  const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `${v.toFixed(0)} ms  ${k}`);
  console.log(JSON.stringify({ port, bytes: text.length, busyMs, rounds }, null, 1));
  console.log(top.join("\n"));
} finally {
  await browser.close();
}
