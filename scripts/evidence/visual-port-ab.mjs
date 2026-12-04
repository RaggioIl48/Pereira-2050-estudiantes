// Alternating A/B frame-time rounds for UNITY-PORT-1. The integrated GPU is shared with the
// desktop and other apps, so single runs vary a lot; alternating versions and taking the median
// of rounds keeps that noise from favouring either side.
//
// Usage (from the repository root):
//   node scripts/evidence/visual-port-ab.mjs --before <baseline root> [--rounds 3] [--run 30] [--zone plaza-bolivar] [--out <folder>]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), [])
);
const rounds = Number(args.rounds ?? 3);
const run = String(args.run ?? 30);
const variants = [
  { label: "antes", root: args.before, query: "" },
  { label: "despues", root: ".", query: "" },
  { label: "despues-calidad-baja", root: ".", query: "?quality=low" },
];
if (!args.before) throw new Error("--before is required");
const zone = args.zone ?? "plaza-bolivar";
const outDir = resolve(args.out ?? "docs/evidence/G1/UNITY-PORT-1");
mkdirSync(outDir, { recursive: true });
const results = Object.fromEntries(variants.map((v) => [v.label, []]));

for (let round = 0; round < rounds; round++) {
  for (const [i, v] of variants.entries()) {
    const label = `ab-${v.label}`;
    const cameraArgs = args.cameras ? ["--cameras", args.cameras] : [];
    execFileSync(process.execPath, ["scripts/evidence/visual-port.mjs", ...cameraArgs, "--root", v.root, "--label", label, "--query", v.query, "--run", run, "--samples", "1", "--zone", zone, "--out", outDir, "--captures", "0", "--port", String(5190 + i)], { stdio: "inherit" });
    const metrics = JSON.parse(readFileSync(resolve(outDir, `${label}-metrics.json`), "utf8"));
    if (metrics.pageErrors.length) throw new Error(label + ": " + metrics.pageErrors.join("\n"));
    results[v.label].push(metrics.benchmark);
  }
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const summary = Object.fromEntries(
  Object.entries(results).map(([label, list]) => [
    label,
    {
      roundMedianFrameMs: list.map((b) => b.summary.medianFrameMs),
      roundP95FrameMs: list.map((b) => b.summary.p95FrameMs),
      medianFrameMs: median(list.map((b) => b.summary.medianFrameMs)),
      p95FrameMs: median(list.map((b) => b.summary.p95FrameMs)),
      drawCalls: list[0].summary.drawCalls,
      triangles: list[0].summary.triangles,
      transferredMB: list[0].transferredMB,
    },
  ])
);
writeFileSync(resolve(outDir, "ab-summary.json"), JSON.stringify({ capturedAt: new Date().toISOString(), zone, rounds, runSeconds: Number(run), summary }, null, 2));
console.log(JSON.stringify(summary, null, 2));
