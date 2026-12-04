# Pinares–Álamos pilot

The educational city loads 40 editable building outlines: 30 in Pinares de San Martín and 10 in Los Álamos. The sector uses the existing Pinares–Álamos road graph and relief. Eligible proposals receive it independently when opened.

## Geography and source data

- WGS84 pilot bounds (west, south, east, north) are `[-75.6902, 4.79915, -75.6865, 4.80310]`. The rectangle covers about 18.01 ha. It lies inside the original simulation terrain, whose east edge is −75.678. The shipped Oriente increments begin at that edge.
- The municipal polygons used for containment were FID 311 (Pinares de San Martín) and FID 76 (Los Álamos). La Julita (FID 407) is the approach to the UTP and remains outside the selected building outlines. Circunvalar is north of the pilot. The Álamos approach begins at Calle 11 and Carrera 23. The municipal project connects it to Pinares, crosses Quebrada La Dulcera, and has a separate branch towards the UTP. [SIGPER neighborhood layer](https://services3.arcgis.com/Zdpg0E6lri7EggIc/arcgis/rest/services/Barrios_del_municipio_de_Pereira/FeatureServer/0), [municipal project](https://www.pereira.gov.co/publicaciones/6782/alcaldia-de-pereira-inicio-la-construccion-de-la-conexion-vial-alamos-pinares/), [UTP engineering plan](https://comunicaciones.utp.edu.co/wp-content/uploads/sites/2/PMT-Esquemas-ALAMOS-PINARES-Model-2.pdf).
- The 24 November OSM comparison found 242 highway ways in the two municipal polygons, all present in the base. The 150 omitted building outlines had less than 12 m² each. The five connected ways labeled “Conexión vial Álamos – Pinares” total 412 m in the game data. No new street is staged. Municipal road lines with uncertain alignment or status were excluded. [OpenStreetMap map extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-75.6927,4.7940,-75.6831,4.8066), [municipal road network](https://services3.arcgis.com/Zdpg0E6lri7EggIc/arcgis/rest/services/Red_Vial_Acuerdo35_ajuste_2025/FeatureServer/0).
- The build uses reviewed AMCO construction polygons and the cadastral construction ID. Source levels become estimated 3, 6 or 15 m heights. All 40 projected polygons are valid and inside their assigned municipal boundary. They total 3,626.53 m², have no pairwise overlap, and have at most 0.833 m² of overlap with an existing outline. [AMCO construction layer](https://services3.arcgis.com/Zdpg0E6lri7EggIc/arcgis/rest/services/Construccion_2026/FeatureServer/0).

| Municipal polygon | West | South | East | North |
| --- | ---: | ---: | ---: | ---: |
| Pinares de San Martín (FID 311) | −75.691277 | 4.800586 | −75.683162 | 4.806508 |
| Los Álamos (FID 76) | −75.692243 | 4.794541 | −75.687905 | 4.801757 |

Bounds above are envelopes of the municipal polygons. The audit checked vertices and footprint containment against the polygons themselves.
## Regenerate the preview

From the repository root:

```powershell
node node_modules/vite-node/vite-node.mjs scripts/evidence/pinares-alamos-preview.ts
```

The input is the frozen [source fixture](../../../../scripts/osm/fixtures/pinares-alamos/footprints.geojson). The generator uses the existing projection, footprint and height helpers. Two runs produced byte-identical [preview data](sector-preview.json) with SHA-256 `9D0D8A8DE305523C6B9B087F270CBB92E1E878D29B967845E07AE37233854547`.

## Verification

- `e4d928d` base recovery found zero OpenCode commits beyond the base and no tracked edits. The untracked file `_probe-why.ts` is still present in the original worktree. Its four example footprints are under 12 m².
- Vitest 573/573 in 83 files, including GIS 11/11 in 7 files. TypeScript passed. The existing tests still cover earlier sector migrations, edits, demolitions, terrain continuity and GIS roads in the traffic graph.
- The educational scene rendered the pilot in an isolated Chromium session with the original terrain at 10 m sampling. Ground samples in the pilot ranged from −19.36 m to +31.42 m relative to the project elevation datum. [Aerial screenshot](aerea.png)
- Chromium applied the isolated preview to an educational proposal. After changing one addition to 23 m, demolishing another, waiting for autosave and reloading, 39 remained and the height edit persisted.

- The driving vehicle spawned on the existing connector centerline, moved 9.2 m and reached 32 km/h in Chromium.
- Native immutable review reported that the active runtime is unsupported. This independent evidence commit has no app source or save-format changes.

## Integration and older clients

The building-only sector applies to the reference city and to autosaved or imported proposals identified as `pereira-ampliada` whose bounds contain the outlines. The loader and file reader share the same attachment rule. Each proposal retains its own entities and metadata. The next save persists `metadata.appliedSectorIds: ["pinares-alamos"]` under schema v3. The existing eastern terrain and save migrations still use their original bounds.

A surviving canonical building ID or the exact AMCO source credit is evidence that the sector has already been applied. In either case the marker is recovered and any missing buildings stay demolished. On first application an ID already assigned to another project element is also left intact. The geographic extent, terrain dimensions and roads are unchanged.

The actual serializer and importer from `72789b8` were exercised in an isolated snapshot. They accepted a current v3 file and discarded the new optional marker on resave. They kept the AMCO credit, edited height and materials, and the surviving buildings. Returning to the current version recovered the marker with one or zero pilot buildings remaining. If a client removes the marker and the AMCO credit and no canonical pilot ID survives, a later import cannot distinguish that project from one that never received the sector.

Build the bundled sector from the same verified fixture:

```powershell
node node_modules/vite-node/vite-node.mjs scripts/evidence/pinares-alamos-preview.ts src/domain/world/pinaresAlamos.data.json
```

The bundled asset and the offline preview have the same SHA-256. No original GIS data file was modified.

## Integrated verification

- `npm test`: 579 tests passed across 84 files, including six new integration and persistence cases. `npm run typecheck`, `npm run lint` and `npm run build` passed. Vite reported the existing chunk size and mixed-import warnings.
- Isolated Chromium normal startup: reference loaded 40 buildings. Edited one to 23 m, changed the facade and demolished a second. Used **Guardar propuesta**, checked IndexedDB, then waited for the saved proposal's state after reloading. The 39 remaining pilot buildings, edit and marker survived.
- Isolated Chromium Toolbox: imported a pre-sector city file, edited the pilot, downloaded the JSON, and imported it again. The marker, 23 m height, facade and demolition matched the exported data.
- Compared `72789b8`'s actual v3 reader and writer with this release, including return to this version with only one or no pilot footprint remaining. The old writer's loss of the optional marker is covered by the recovery behavior above. The unrelated project's parsed data and export bytes matched.

## Independent integration branch

On 2026-11-24, local refs and the educational release evidence still identified `codex/pereira-2050-educativo` at `e4d928d` as the latest verified consolidation. Newer tips held separate group-proposal, road-junction and Circunvalar work. The candidate `ea53c08` was absent from the consolidated history and content. Integration is on `codex/pereira-2050-pinares-integracion`, from that verified base, with the accepted production tree and an additional regression test.

- Vitest passed 580 tests in 84 files, including persistence, GIS and the educational editor. TypeScript, ESLint and the production build passed.
- Using the application demolition command, the extra regression goes from 40 to zero. The current serializer, importer and autosave reload preserve zero and retain the sector marker.
- The actual `e4d928d` reader and writer were run on the exported all-demolished file. The writer omits the marker and preserves the AMCO attribution. Returning to the current reader restores the marker and keeps zero buildings. Other older versions were not verified. A file with neither the marker nor the AMCO attribution nor any surviving sector ID is indistinguishable from a pre-sector file. Removing all three signals reproduced a refill of 40.
- Chromium on the full integrated map loaded all 40 uniquely identified footprints inside the pilot box and changed all 40 heights to 23 m through the editing command. After demolition, the Toolbox download contained zero pilot buildings. Import into the restored reference, educational save and IndexedDB reload kept zero.
- Independent verification repeated the old and current round trips and confirmed equality to the accepted production and GIS trees.

Run from the integration worktree:

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5230 --strictPort --open
```
