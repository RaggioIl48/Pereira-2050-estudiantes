# Circunvalar · La Julia to Carrera 15

The 80.16 m extension starts at the end of the accepted Fundadores–La Julia pilot, crosses Calle 9 and reaches Carrera 15. It reuses the existing street kit and the terrain-derived, junction-pinned road profile. The Calle 6 intersection is a separate improved junction farther east. The next uncompleted avenue way is OSM 375279945.

## Open and compare

Run from this worktree.

```powershell
npm run dev -- --host 127.0.0.1 --port 5236 --strictPort
```

Open `http://127.0.0.1:5236/?quality=low`, choose **Circunvalar · La Julia** in **Ir a un lugar**, and follow the avenue toward Carrera 15. In **Conducir**, the tested direction follows the OSM node order toward La Rebeca.

| Camera | Base `57cd1b0` | Extension |
| --- | --- | --- |
| Aerial | [Before](before-aerial.png) | [After](after-aerial.png) |
| Street level | [Before](before-street.png) | [After](after-street.png) |

## Geographic evidence

Approximate WGS84 reference points follow the west-to-east journey. Building and park positions refer to their footprint or POI. La Rebeca and the clinic occupy opposite sides of the corridor.

| Place | Latitude, longitude | Evidence |
| --- | --- | --- |
| Movich Hotel de Pereira | 4.808793, −75.691961 | [OSM footprint](https://www.openstreetmap.org/way/128799666), [UTP hotel photographs 13–14 and location map 16](https://repositorio.utp.edu.co/server/api/core/bitstreams/c4e25598-cc62-43bd-aac6-453655e882eb/content) |
| Pereira Plaza | 4.80820, −75.69173 | [OSM footprint](https://www.openstreetmap.org/way/128799665), [Pereira tourism directory](https://pereira.travel/centros-comerciales/) |
| Fundadores / Prometeo | 4.808357, −75.689635 | [OSM park](https://www.openstreetmap.org/way/554568378), [municipal park circuit](https://www.pereira.gov.co/publicaciones/849/la-empresa-de-desarrollo-urbano-de-pereira-muestra-su-oferta-de-parques-y-se-prepara-para-darle-continuidad-al-circuito-con-mas-zonas-verdes-para-la-gente/) |
| La Julia | 4.807908, −75.686960 | [OSM park](https://www.openstreetmap.org/way/975803778), [Sociedad de Mejoras park and photographs](https://www.smpereira.org/es/parques-de-la-sociedad-de-mejoras-de-pereira) |
| La Rebeca | 4.808121, −75.680858 | [OSM park](https://www.openstreetmap.org/relation/7747943), [restoration report and photographs](https://www.proyectopatrimonio.info/wp-content/uploads/2020/08/2-Informe-Intervenci%C3%B3n-Rebeca.pdf) |
| Clínica Comfamiliar | 4.806576, −75.680633 | [OSM clinic](https://www.openstreetmap.org/relation/7747863), [official address and services](https://comfamiliar.com/atencion-al-usuario/servicios-y-canales-de-atencion/) |

The clinic access inventory distinguishes [the one-way approach](https://www.openstreetmap.org/way/1053712659) to the private gate, [the one-way exit](https://www.openstreetmap.org/way/1053712658) from the lift gate at 4.807324, −75.681192 to the [signalized crossing](https://www.openstreetmap.org/node/10289722058), and the [second gated service way](https://www.openstreetmap.org/way/1053712657). The municipal report supplies a [georeferenced street photograph at Calle 5 and another at La Rebeca](https://attachments.tender-service.com/03/1175/117567257_bf236cd393315fc9d815789888b87e16/ANALISISDELSECTORDEFINITIVO.pdf) (figures 9 and 10). The [city mobility notice](https://www.pereira.gov.co/publicaciones/648/mantenimiento-y-pintura-a-los-reductores-de-velocidad-tipo-pompeyanos/) independently locates pedestrian crossings near Pereira Plaza, Fundadores and La Julia.

### Implemented road

| Connection | OSM node | WGS84 | Local X/Z, metres |
| --- | --- | --- | --- |
| La Julia seam with 560104833 | 881241230 | 4.8081746, −75.6868909 | 858.40, 683.47 |
| Calle 9 with 76460685 | 881195526 | 4.8080823, −75.6867820 | 870.47, 693.73 |
| Carrera 15 with 835949023 and 375279945 | 881263487 | 4.8077051, −75.6863420 | 919.22, 735.68 |

The base GIS contains all six vertices and the shared graph nodes. Reprojecting the six OSM coordinates to the simulator frame matched the saved vertices within 6.2 mm, consistent with centimetre rounding in the dataset. The original [OpenStreetMap extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-75.691,4.8045,-75.679,4.8094), retained from the November 22 corridor survey, identifies [way 375279944](https://www.openstreetmap.org/way/375279944) as one-way asphalt with three motor lanes and a two-way cycle lane on the left. The two zebra centers are [10273752371 on the avenue](https://www.openstreetmap.org/node/10273752371) and [10273752370 on Calle 9](https://www.openstreetmap.org/node/10273752370). The shared corner uses one paint surface in plan. The Carrera 15 junction has no mapped zebra within this way.

The 10.5 m footprint is inherited. The 2 m cycle allocation, paint color and kerb dimensions are visual estimates. The estimated profile uses the existing DEM and holds three junctions at 14.59, 14.43 and 21.15 m relative to the Plaza de Bolívar datum. The 12% bound is a simulator parameter. The traffic graph is undirected. The live traffic check measures vehicle activity. The OSM turn and direction constraints are outside that check.

## Verification

- Vitest passed 622 tests across 91 files. ESLint and the production build passed. The build includes TypeScript and reports the baseline mixed-import and large-bundle warnings.
- The focused tests compare the previous grade profiles exactly against the base, sample one pavement across the new carriageway, check the three graph junctions and keep the 12% limit. They also move a road node, reduce the road width to 2 m and reopen the exported v3 project with the edit and OSM ID intact.
- Independent verification sampled 55 carriageway points around all three ties and found continuous pavement above the conditioned terrain. It verified all 103 Calle 9 paint triangle centers at approximately 8 mm above the resolved pavement and confirmed markings fit the edited width.
- On the final version, Chromium drove from the approved pilot to station 82.45 m, 2.29 m past Carrera 15. Maximum lateral deviation from the OSM axis was 0.95 m. The largest between-frame elevation change was 0.208 m. The local traffic run reached 40 simulated vehicles and 40 models.
- The runtime did not support the native immutable review. The independent geometry verification was performed separately.

## Reproduce

```powershell
npm test -- tests/unit/gis/circunvalarContinuation.test.ts tests/unit/gis/circunvalarGrade.test.ts
node scripts/evidence/circunvalar-continuation.mjs after .
```

Set `PEREIRA_CHROMIUM` to the path of an installed Chromium browser if Playwright Chromium is unavailable. To reproduce the baseline shots, run the same runner with `before` and a checkout at `57cd1b0`. The camera rig and low preset are the same in both sets. The browser uses SwiftShader and one tab.
