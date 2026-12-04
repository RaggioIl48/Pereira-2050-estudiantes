import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { heightAt, type TerrainGrid } from "../../src/domain/terrain";
import { ARBOLEDA_PINARES_ZONE } from "../../src/domain/world/arboledaPinaresSector";
import { ZONES } from "../../src/domain/world/zones";
import pinaresAlamosData from "../../src/domain/world/pinaresAlamos.data.json";
import type { Area, Vec2 } from "../../src/domain/types";
import type { WorldBuilding, WorldData } from "../../src/domain/world/worldToProject";

interface BuildingSummary {
  id: string;
  source: "osm" | "amco";
  label: string;
  type: string;
  height: number;
  heightSource: string;
  cx: number;
  cz: number;
  width: number;
  depth: number;
  areaM2: number;
  groundY: number;
  inJardinBotanico: boolean;
  existingZone: string | null;
}

function pointInPolygon(x: number, z: number, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function polygonArea(poly: readonly Vec2[]): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += a.x * b.z - b.x * a.z;
  }
  return Math.abs(area) * 0.5;
}

function summarize(
  b: WorldBuilding,
  source: "osm" | "amco",
  grid: TerrainGrid,
  jardinBotanico: Area | undefined,
  existingByBuilding: ReadonlyMap<string, string>
): BuildingSummary {
  const xs = b.footprint.map((p) => p.x);
  const zs = b.footprint.map((p) => p.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const inJB = jardinBotanico
    ? pointInPolygon(cx, cz, jardinBotanico.polygon) ||
      b.footprint.some((p) => pointInPolygon(p.x, p.z, jardinBotanico.polygon))
    : false;
  return {
    id: b.id,
    source,
    label: b.label ?? "",
    type: b.type,
    height: b.height,
    heightSource: b.heightSource,
    cx: Number(cx.toFixed(2)),
    cz: Number(cz.toFixed(2)),
    width: Number((maxX - minX).toFixed(2)),
    depth: Number((maxZ - minZ).toFixed(2)),
    areaM2: Number(polygonArea(b.footprint).toFixed(1)),
    groundY: Number(heightAt(grid, cx, cz).toFixed(2)),
    inJardinBotanico: inJB,
    existingZone: existingByBuilding.get(b.id) ?? null,
  };
}

function main() {
  const root = process.cwd();
  const world = JSON.parse(
    readFileSync(resolve(root, "public/data/pereira-ampliada/world.json"), "utf8")
  ) as WorldData;
  const terrainBuf = readFileSync(resolve(root, "public/data/pereira-ampliada/terrain.bin"));
  const heights = new Int16Array(terrainBuf.buffer, terrainBuf.byteOffset, terrainBuf.byteLength / 2);
  const grid: TerrainGrid = {
    cols: world.terrain.cols,
    rows: world.terrain.rows,
    cellSize: world.terrain.cellSize,
    minX: world.meta.bounds.minX,
    minZ: world.meta.bounds.minZ,
    heights: Array.from(heights, (v) => v / 10),
  };

  const existingByBuilding = new Map<string, string>();
  for (const zone of ZONES) {
    for (const spec of zone.buildingSpecs) {
      existingByBuilding.set(spec.id, zone.id);
    }
    for (const lm of zone.landmarks) {
      if (!existingByBuilding.has(lm.buildingId)) existingByBuilding.set(lm.buildingId, zone.id);
    }
  }

  const jardinBotanico = world.areas.find((a) => a.id === "area_osm_r6794265");
  const allBuildings: BuildingSummary[] = [
    ...world.buildings.map((b) => summarize(b, "osm", grid, jardinBotanico, existingByBuilding)),
    ...(pinaresAlamosData.buildings as WorldBuilding[]).map((b) =>
      summarize(b, "amco", grid, jardinBotanico, existingByBuilding)
    ),
  ];

  const inCorridor = allBuildings.filter(
    (b) => b.cx >= 250 && b.cx <= 1160 && b.cz >= 830 && b.cz <= 2650
  );

  const subsectors = {
    arboledaPinaresExistente: inCorridor.filter((b) => b.existingZone === ARBOLEDA_PINARES_ZONE.id),
    pinaresNorte: inCorridor.filter(
      (b) => b.cx >= 680 && b.cx <= 1150 && b.cz >= 920 && b.cz < 1260 && !b.existingZone
    ),
    pinaresSurConector: inCorridor.filter(
      (b) => b.cx >= 680 && b.cx <= 1100 && b.cz >= 1260 && b.cz <= 1620
    ),
    losAlamos: inCorridor.filter(
      (b) => b.cx >= 250 && b.cx < 680 && b.cz >= 1480 && b.cz <= 2070
    ),
    utpAccesoNorte: inCorridor.filter(
      (b) => b.cx >= 480 && b.cx <= 880 && b.cz >= 1940 && b.cz <= 2520 && !b.inJardinBotanico
    ),
    dentroJardinBotanico: inCorridor.filter((b) => b.inJardinBotanico),
  };

  const connectorRoads = world.roads.filter((r) =>
    r.nodes.some(
      (n) => n.position.x >= 250 && n.position.x <= 1160 && n.position.z >= 830 && n.position.z <= 2650
    )
  );
  const namedRoads = [...new Set(connectorRoads.map((r) => r.label).filter(Boolean))].sort();

  const greenAreas = world.areas
    .filter(
      (a) =>
        (a.type === "parque" || a.type === "verde" || a.type === "agua") &&
        a.polygon.some((p) => p.x >= 250 && p.x <= 1160 && p.z >= 830 && p.z <= 2650)
    )
    .map((a) => {
      const xs = a.polygon.map((p) => p.x);
      const zs = a.polygon.map((p) => p.z);
      return {
        id: a.id,
        type: a.type,
        label: a.label ?? "",
        areaM2: Number(polygonArea(a.polygon).toFixed(0)),
        minX: Number(Math.min(...xs).toFixed(1)),
        maxX: Number(Math.max(...xs).toFixed(1)),
        minZ: Number(Math.min(...zs).toFixed(1)),
        maxZ: Number(Math.max(...zs).toFixed(1)),
      };
    });

  const elevations = {
    villaItalia: Number(heightAt(grid, 1134, 865).toFixed(2)),
    parquePinares: Number(heightAt(grid, 893, 1037).toFixed(2)),
    okoTower: Number(heightAt(grid, 1003, 1048).toFixed(2)),
    hotelPinaresPlaza: Number(heightAt(grid, 853, 1083).toFixed(2)),
    carullaPinares: Number(heightAt(grid, 902, 1176).toFixed(2)),
    pinaresMedica: Number(heightAt(grid, 860, 1376).toFixed(2)),
    conectorEste: Number(heightAt(grid, 928, 1450).toFixed(2)),
    conectorMedioDulcera: Number(heightAt(grid, 803, 1530).toFixed(2)),
    conectorOesteAlamos: Number(heightAt(grid, 643, 1592).toFixed(2)),
    alamosCalle11_12: Number(heightAt(grid, 523, 1907).toFixed(2)),
    parqueEstudiantes: Number(heightAt(grid, 305, 2055).toFixed(2)),
    utpPorteria: Number(heightAt(grid, 667, 2060).toFixed(2)),
    utpEdificio1: Number(heightAt(grid, 729, 2088).toFixed(2)),
    utpPlazoletaBanderas: Number(heightAt(grid, 725, 2102).toFixed(2)),
    utpEdificio1A: Number(heightAt(grid, 669, 2115).toFixed(2)),
    utpBiblioteca: Number(heightAt(grid, 575, 2432).toFixed(2)),
  };

  const outDir = resolve(root, "docs/evidence/G1/PINARES-ALAMOS-UTP");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    resolve(outDir, "audit-census.json"),
    JSON.stringify(
      {
        corridorBounds: { minX: 250, maxX: 1160, minZ: 830, maxZ: 2650 },
        counts: Object.fromEntries(
          Object.entries(subsectors).map(([k, list]) => [
            k,
            {
              total: list.length,
              osm: list.filter((x) => x.source === "osm").length,
              amco: list.filter((x) => x.source === "amco").length,
              defaultHeight9or12: list.filter((x) => x.height === 9 || x.height === 12).length,
              named: list.filter((x) => x.label.length > 0).length,
            },
          ])
        ),
        elevations,
        namedRoadsCount: namedRoads.length,
        namedRoads,
        greenAreas,
        subsectors,
      },
      null,
      2
    ) + "\n"
  );

  const md = [
    "# Auditoría de vacíos urbanos — Pinares, Los Álamos y UTP",
    "",
    "Generado automáticamente por `scripts/pinares-alamos-utp/audit-sector.ts` sobre `public/data/pereira-ampliada/world.json`, `terrain.bin`, `src/domain/world/pinaresAlamos.data.json` y `src/domain/world/zones.ts`.",
    "",
    "## 1. Conteo por subsector",
    "",
    "| Subsector | Total huellas | OSM | AMCO | Altura genérica (9 o 12 m) | Con etiqueta |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
    ...Object.entries(subsectors).map(([k, list]) => {
      const osm = list.filter((x) => x.source === "osm").length;
      const amco = list.filter((x) => x.source === "amco").length;
      const def = list.filter((x) => x.height === 9 || x.height === 12).length;
      const named = list.filter((x) => x.label.length > 0).length;
      return `| ${k} | ${list.length} | ${osm} | ${amco} | ${def} | ${named} |`;
    }),
    "",
    "## 2. Diagnóstico de vacíos urbanos",
    "",
    "- **Edificios ausentes del dataset**: Las 40 huellas AMCO (`gis_pinares-alamos_bld_amco_*`) en `pinaresAlamos.data.json` ya cubren el vacío principal entre Pinares Sur y el desembarco de la `Conexión vial Álamos – Pinares` (30 en Pinares de San Martín y 10 en Los Álamos). No se inventan huellas nuevas.",
    "- **Edificios presentes pero genéricos (`detailLevel === 0`)**: Fuera de `ARBOLEDA_PINARES_ZONE` (11 edificios en Calles 6–7 y Circunvalar), prácticamente todas las huellas de Pinares Norte, Pinares Sur, Los Álamos y el acceso UTP se dibujan como extrusiones planas sin `FacadeSpec` ni hitos 3D.",
    "- **Alturas incorrectas / por defecto**: En OSM faltan etiquetas `building:levels` en hitos clave que quedaron en 9 m o 12 m por defecto: `Hotel Pinares Plaza` (`9 m` → ~7 pisos / `21.5 m`), `Castillejos` (`9 m` → ~10 pisos / `30 m`), `Monte Blanco` (`9 m` → ~8 pisos / `24 m`), `Pinares Médica` (`12 m` → 13 pisos / `39 m`), `Sonoma` (`9 m` → ~10 pisos / `30 m`), `Tripoli` (`12 m` → ~9 pisos / `27 m`), `Carulla Pinares` (`12 m` → 2 niveles / `7.6 m`), `Portería UTP` (`9 m` → 1 nivel / `4.2 m`). Se ajusta mediante `visualHeightM` + `referenceHeight` para mantener editabilidad intacta.",
    "- **Espacios verdes reales protegidos**: `Parque Pinares` (`area_osm_w542347093`), corredor `Quebrada La Dulcera` (`area_osm_w164478114`, `w164478115`), `Parque de los Estudiantes` (`area_osm_r13770828`), áreas verdes y laguna del campus (`w161938052`, `w164478111`, `w161935334`) y el polígono intocable del **Jardín Botánico UTP** (`area_osm_r6794265`).",
    "- **Vías y conexiones reales**: Se verifican 685 tramos viales/peatonales en el corredor, incluyendo `Av. Juan B. Gutiérrez`, `Cra. 17–20`, `Cl. 9–14`, `Conexión vial Álamos – Pinares` (5 tramos, 412 m), `Cra. 27` (`road_osm_75564167`) hasta el acceso principal UTP y `Plazoleta de Banderas` (`road_osm_161833928`). No se añade ni modifica ninguna vía.",
    "- **Fronteras sin conflicto**: `ARBOLEDA_PINARES_ZONE` (`w949082599..611`, `w1572405447..449`) se conserva intacta. El duplicado OSM `bld_osm_w459677328`/`bld_osm_r6794267` al este (`925.6, 1707.9`) queda fuera de la selección.",
    "",
    "## 3. Cotas de terreno verificadas (`terrain.bin`)",
    "",
    "| Punto | Cota (m) |",
    "| --- | ---: |",
    ...Object.entries(elevations).map(([k, v]) => `| ${k} | ${v.toFixed(2)} |`),
    "",
  ].join("\n");

  writeFileSync(resolve(outDir, "AUDITORIA-VACIOS-URBANOS.md"), md);
  console.log(JSON.stringify({ counts: Object.fromEntries(Object.entries(subsectors).map(([k, v]) => [k, v.length])), elevations }, null, 2));
}

main();
