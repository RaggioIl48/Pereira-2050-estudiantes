// Usage: node scripts/evidence/circunvalar-corridor/plot.mjs [dir]
// Longitudinal profile of the corridor before and after, as an SVG, from <dir>/{antes,despues}/profile.csv.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(process.argv[2] ?? "docs/evidence/G1/CIRCUNVALAR-VIAL/perfiles");
const read = (name) => readFileSync(resolve(dir, name, "profile.csv"), "utf8").trim().split(/\r?\n/).slice(1).map((line) => {
  const [s, x, z, roadId, rawGround, ground, profileY, wheelY] = line.split(",");
  return { s: +s, roadId, rawGround: +rawGround, ground: +ground, profileY: +profileY, wheelY: +wheelY };
});
const before = read("antes"), after = read("despues");
const W = 1400, H = 560, left = 60, right = 20, top = 40, bottom = 60;
const sMax = Math.max(...after.map((p) => p.s));
const ys = [...before, ...after].flatMap((p) => [p.rawGround, p.wheelY]).filter(Number.isFinite);
const yMin = Math.floor(Math.min(...ys) - 1), yMax = Math.ceil(Math.max(...ys) + 1);
const X = (s) => left + (s / sMax) * (W - left - right);
const Y = (y) => top + (1 - (y - yMin) / (yMax - yMin)) * (H - top - bottom);
const path = (points, key) => points.filter((p) => Number.isFinite(p[key]))
  .map((p, i) => `${i ? "L" : "M"}${X(p.s).toFixed(1)},${Y(p[key]).toFixed(1)}`).join("");
const grid = [];
for (let y = Math.ceil(yMin / 5) * 5; y <= yMax; y += 5) {
  grid.push(`<line x1="${left}" x2="${W - right}" y1="${Y(y)}" y2="${Y(y)}" stroke="#e5e5e5"/><text x="${left - 8}" y="${Y(y) + 4}" text-anchor="end">${y}</text>`);
}
for (let s = 0; s <= sMax; s += 100) {
  grid.push(`<line y1="${top}" y2="${H - bottom}" x1="${X(s)}" x2="${X(s)}" stroke="#eeeeee"/><text x="${X(s)}" y="${H - bottom + 18}" text-anchor="middle">${s}</text>`);
}
const marks = [
  [0, "Calle 8"], [174, "Calle 6"], [217, "Arboleda (valle)"], [343, "Calle 4 Bis"], [412, "Av. JBG"], [838, "Calle 1"],
].map(([s, text]) => `<line y1="${top}" y2="${H - bottom}" x1="${X(s)}" x2="${X(s)}" stroke="#999" stroke-dasharray="3 4"/><text x="${X(s) + 4}" y="${top + 12}">${text}</text>`);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="sans-serif" font-size="12" fill="#333">
<rect width="${W}" height="${H}" fill="#fff"/>
<text x="${left}" y="22" font-size="15" font-weight="bold">Avenida Circunvalar, Calle 8 → Calle 1 (Parque Arboleda – Parque La Rebeca): perfil longitudinal</text>
${grid.join("\n")}
${marks.join("\n")}
<path d="${path(before, "rawGround")}" fill="none" stroke="#b08850" stroke-width="1.5"/>
<path d="${path(before, "wheelY")}" fill="none" stroke="#d04040" stroke-width="1.5"/>
<path d="${path(after, "wheelY")}" fill="none" stroke="#2060c0" stroke-width="2"/>
<g transform="translate(${left + 10},${H - 22})">
<line x2="24" stroke="#b08850" stroke-width="2"/><text x="30" y="4">terreno SRTM (sin condicionar)</text>
<line x1="250" x2="274" stroke="#d04040" stroke-width="2"/><text x="280" y="4">rueda antes (pavimento dibujado)</text>
<line x1="510" x2="534" stroke="#2060c0" stroke-width="2"/><text x="540" y="4">rueda después (rasante estimada)</text>
<text x="800" y="4">abscisa s (m) · cota (m) · exageración vertical ${(((H - top - bottom) / (yMax - yMin)) / ((W - left - right) / sMax)).toFixed(1)}×</text>
</g>
</svg>
`;
writeFileSync(resolve(dir, "perfil-longitudinal.svg"), svg);
console.log(`wrote ${resolve(dir, "perfil-longitudinal.svg")} (${before.length} / ${after.length} stations, y ${yMin}..${yMax})`);
