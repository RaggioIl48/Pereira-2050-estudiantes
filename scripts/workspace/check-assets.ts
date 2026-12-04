// Asset and sector manifest for one checkout of Pereira 2050. Read only.
// Usage (vite-node owns --root, so the target comes from the environment):
//   $env:P2050_ASSET_ROOT = '<checkout>'; $env:P2050_ASSET_OUT = 'manifest.json'
//   npx vite-node scripts/workspace/check-assets.ts
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import {
  WATCHED_SECTORS,
  extractAssetRefs,
  extractScriptRefs,
  findDuplicates,
  isAbsoluteWindowsOrPosix,
  matchSectorFiles,
  type BlobEntry,
} from "./assetManifest";

const root = resolve(process.env.P2050_ASSET_ROOT || process.cwd());
const out = process.env.P2050_ASSET_OUT || "";
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } });

const posix = (p: string) => p.split(sep).join("/");
const tracked = git("ls-files", "-z").split("\0").filter(Boolean);
const head = git("rev-parse", "HEAD").trim();

function walk(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

// 1. Model references from src resolve to files under public/
const publicDir = join(root, "public");
const publicFiles = walk(publicDir).map((f) => posix(relative(publicDir, f)));
const publicBasenames = new Map<string, string[]>();
for (const f of publicFiles) publicBasenames.set(basename(f), [...(publicBasenames.get(basename(f)) ?? []), f]);
const srcFiles = tracked.filter((p) => p.startsWith("src/") && /\.(ts|tsx|json)$/.test(p));
const missingModels: { ref: string; in: string }[] = [];
const referencedBasenames = new Set<string>();
let modelRefs = 0;
for (const file of srcFiles) {
  const text = readFileSync(join(root, file), "utf8");
  for (const ref of extractAssetRefs(text)) {
    modelRefs++;
    referencedBasenames.add(basename(ref.raw));
    const ok = ref.kind === "path" ? existsSync(join(publicDir, ref.raw)) : publicBasenames.has(ref.raw);
    if (!ok) missingModels.push({ ref: ref.raw, in: file });
  }
}
const models = publicFiles.filter((f) => /\.(glb|gltf)$/.test(f));
const unreferencedModels = models.filter((f) => !referencedBasenames.has(basename(f)));

// 2. GIS / world data
const worldFiles = publicFiles.filter((f) => /^data\/.+\.json$/.test(f));
const gis = worldFiles.map((f) => {
  try {
    const data = JSON.parse(readFileSync(join(publicDir, f), "utf8"));
    const counts: Record<string, number> = {};
    for (const [k, v] of Object.entries(data)) if (Array.isArray(v)) counts[k] = v.length;
    return { file: `public/${f}`, ok: true, counts };
  } catch (e) {
    return { file: `public/${f}`, ok: false, error: String(e) };
  }
});
const osmFixtures = tracked.filter((p) => p.startsWith("scripts/osm/fixtures/")).length;
const gisCache = existsSync(join(root, ".cache"));

// 3. Blender and Python scripts find their sources
const scripts = tracked.filter((p) => (p.startsWith("art/") || p.startsWith("scripts/")) && p.endsWith(".py"));
const trackedSet = new Set(tracked);
const trackedBasenames = new Set(tracked.map((p) => basename(p)));
const scriptIssues: { script: string; ref: string; problem: string }[] = [];
for (const s of scripts) {
  const text = readFileSync(join(root, s), "utf8");
  for (const ref of extractScriptRefs(text)) {
    if (isAbsoluteWindowsOrPosix(ref)) {
      scriptIssues.push({ script: s, ref, problem: "ruta absoluta: no es reproducible en otra carpeta" });
      continue;
    }
    const candidates = [posix(join(dirname(s), ref)), posix(ref)].map((p) => posix(relative(root, resolve(root, p))));
    const found = candidates.some((p) => trackedSet.has(p) || existsSync(join(root, p))) || trackedBasenames.has(basename(ref));
    if (!found) scriptIssues.push({ script: s, ref, problem: "no se encontro (puede ser una salida generada)" });
  }
}

// 4. Test fixtures referenced by tests
const testFiles = tracked.filter((p) => p.startsWith("tests/") && /\.(ts|tsx)$/.test(p));
const missingFixtures: { test: string; ref: string }[] = [];
for (const t of testFiles) {
  const text = readFileSync(join(root, t), "utf8");
  for (const m of text.matchAll(/["'`]((?:\.{1,2}\/|tests\/|scripts\/|public\/|docs\/)[^"'`\s$]*\.(?:json|geojson|csv|glb|png|txt))["'`]/g)) {
    const ref = m[1];
    const p1 = posix(relative(root, resolve(root, dirname(t), ref)));
    const p2 = posix(ref);
    if (!trackedSet.has(p1) && !trackedSet.has(p2) && !existsSync(join(root, p1)) && !existsSync(join(root, p2))) {
      missingFixtures.push({ test: t, ref });
    }
  }
}

// 5. Duplicated large files (same Git blob at several paths)
const staged = git("ls-files", "-s", "-z").split("\0").filter(Boolean);
const blobIds = staged.map((l) => {
  const [meta, path] = l.split("\t");
  return { blob: meta.split(" ")[1], path };
});
const sizes = new Map<string, number>();
const batch = execFileSync("git", ["cat-file", "--batch-check=%(objectname) %(objectsize)"], {
  cwd: root,
  input: [...new Set(blobIds.map((b) => b.blob))].join("\n") + "\n",
  encoding: "utf8",
  maxBuffer: 256 * 1024 * 1024,
});
for (const line of batch.split("\n").filter(Boolean)) {
  const [id, size] = line.split(" ");
  sizes.set(id, Number(size));
}
const entries: BlobEntry[] = blobIds.map((b) => ({ ...b, size: sizes.get(b.blob) ?? 0 }));
const duplicates = findDuplicates(entries);
const duplicateBytes = duplicates.reduce((s, d) => s + d.size * (d.paths.length - 1), 0);
const totalBytes = entries.reduce((s, e) => s + e.size, 0);
const byTop = new Map<string, number>();
for (const e of entries) byTop.set(e.path.split("/")[0], (byTop.get(e.path.split("/")[0]) ?? 0) + e.size);

// 6. Sectors: integrated deliveries still in history, and files per watched sector
let deliveries: { id: string; integrationCommit: string; inHistory: boolean }[] = [];
const manifestPath = join(root, "docs", "consolidation-manifest.json");
if (existsSync(manifestPath)) {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  deliveries = (manifest.deliveries ?? []).map((d: { id: string; integrationCommit: string }) => {
    let inHistory = false;
    try {
      git("merge-base", "--is-ancestor", d.integrationCommit, "HEAD");
      inHistory = true;
    } catch {
      inHistory = false;
    }
    return { id: d.id, integrationCommit: d.integrationCommit, inHistory };
  });
}
const sectors = WATCHED_SECTORS.map((s) => {
  const files = matchSectorFiles(tracked, s.keys);
  return {
    id: s.id,
    label: s.label,
    src: files.filter((f) => f.startsWith("src/")).length,
    models: files.filter((f) => f.startsWith("public/") && /\.(glb|gltf)$/.test(f)).length,
    tests: files.filter((f) => f.startsWith("tests/")).length,
    art: files.filter((f) => f.startsWith("art/")).length,
    present: files.some((f) => f.startsWith("src/")),
  };
});

const report = {
  schemaVersion: 1,
  root,
  head,
  generatedAt: new Date().toISOString(),
  totals: { trackedFiles: tracked.length, trackedMB: +(totalBytes / 2 ** 20).toFixed(1), byTopFolderMB: Object.fromEntries([...byTop].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / 2 ** 20).toFixed(1)])) },
  models: { count: models.length, references: modelRefs, missing: missingModels, unreferenced: unreferencedModels },
  gis: { worldFiles: gis, osmFixtures, cacheFolderPresent: gisCache },
  blenderScripts: { count: scripts.length, issues: scriptIssues },
  testFixtures: { testFiles: testFiles.length, missing: missingFixtures },
  duplicates: { groups: duplicates.length, wastedMB: +(duplicateBytes / 2 ** 20).toFixed(1), top: duplicates.slice(0, 15) },
  deliveries,
  sectors,
};

if (out) writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
const fail = missingModels.length > 0 || gis.some((g) => !g.ok) || missingFixtures.length > 0 || deliveries.some((d) => !d.inHistory);
console.log(`Activos de ${root} @ ${head.slice(0, 10)}`);
console.log(`  Modelos: ${models.length} GLB/GLTF, ${modelRefs} referencias, ${missingModels.length} faltantes, ${unreferencedModels.length} sin referencia directa`);
for (const m of missingModels.slice(0, 20)) console.log(`    FALTA ${m.ref} (en ${m.in})`);
console.log(`  GIS: ${gis.filter((g) => g.ok).length}/${gis.length} archivos de mundo validos, ${osmFixtures} fixtures OSM, .cache ${gisCache ? "presente" : "ausente (solo hace falta para regenerar datos)"}`);
console.log(`  Scripts Blender/Python: ${scripts.length}, ${scriptIssues.length} referencias a revisar`);
console.log(`  Fixtures de pruebas: ${missingFixtures.length} faltantes en ${testFiles.length} archivos de prueba`);
for (const m of missingFixtures.slice(0, 20)) console.log(`    FALTA ${m.ref} (en ${m.test})`);
console.log(`  Duplicados >=100 KB: ${duplicates.length} grupos, ${report.duplicates.wastedMB} MB repetidos; repo ${report.totals.trackedMB} MB`);
console.log(`  Entregas del manifiesto en el historial: ${deliveries.filter((d) => d.inHistory).length}/${deliveries.length}`);
for (const d of deliveries.filter((x) => !x.inHistory)) console.log(`    FUERA DEL HISTORIAL ${d.id} ${d.integrationCommit}`);
console.log("  Sectores vigilados:");
for (const s of sectors) console.log(`    ${s.present ? "si" : "NO"}  ${s.label.padEnd(26)} src ${s.src}, modelos ${s.models}, pruebas ${s.tests}, art ${s.art}`);
if (out) console.log(`  Informe: ${out}`);
process.exitCode = fail ? 1 : 0;
