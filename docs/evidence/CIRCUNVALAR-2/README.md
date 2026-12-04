# Circunvalar 2.0 · Carrera 15 to Calle 8

The extension finishes 102.59 m of the existing avenue, OSM [way 375279945](https://www.openstreetmap.org/way/375279945), connecting the previous Calle 9 delivery to Calle 8 via Calle 8 Bis. It uses the same graded asphalt, sidewalk, gutter, kerb and marking kit. The six accepted Fundadores–La Julia profiles and the previous 80.16 m profile retain their original height arrays.

## Open and compare

Run `npm run dev -- --host 127.0.0.1 --port 5238 --strictPort`. Open `http://127.0.0.1:5238/?quality=low`, choose **Circunvalar · La Julia** in **Ir a un lugar**, and drive through Calle 9 and Carrera 15 toward Calle 8.

| View | Base `468e3c3` | Extension |
| --- | --- | --- |
| Aerial | [Before](before-aerial.png) | [After](after-aerial.png) |
| Street level | [Before](before-street.png) | [After](after-street.png) |

## GIS and finish

| Connection | OSM node | WGS84 | Station |
| --- | --- | --- | ---: |
| Carrera 15, join to 375279944 | 881263487 | 4.8077051, −75.6863420 | 0.00 m |
| Calle 8 Bis, way 523926230 | 5099558032 | 4.8073718, −75.6859400 | 57.94 m |
| Calle 8, way 541951068 and avenue 541950713 | 881196005 | 4.8071196, −75.6856266 | 102.59 m |

All six source vertices lie within 6.8 mm of their reprojection to the application's local frame, consistent with centimetre rounding. The existing cross-section is 10.5 m in the simulation. The archived [OSM corridor extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-75.691,4.8045,-75.679,4.8094) supplies the three motor lanes, existing one-way orientation, asphalt and two-way cycle lane on the left. Cycle width, kerb dimensions and vertical profile are estimates. The 12% maximum applies to the profile for this simulator.

The explicit [avenue zebra 10287853326](https://www.openstreetmap.org/node/10287853326) is at station 76.83 m. The mark 4.07 m farther east, [14322982479](https://www.openstreetmap.org/node/14322982479), has a generic marking tag. The known [Calle 8 side zebra 10273726707](https://www.openstreetmap.org/node/10273726707) lies about 12 m along that side street, at the boundary of two ways. Both remain for a later evidence check or side-street treatment. The [municipal street plan](https://www.pereira.gov.co/loader.php?idFile=174848&lFuncion=exposeDocument&lTipo=descargas&lServicio=Tools2) and [municipal study with photographs](https://attachments.tender-service.com/03/1175/117567257_bf236cd393315fc9d815789888b87e16/ANALISISDELSECTORDEFINITIVO.pdf) support the corridor context. See the [previous delivery](../CIRCUNVALAR-LA-JULIA-CARRERA-15/README.md) for Movich, Pereira Plaza, Fundadores, La Julia, La Rebeca and Comfamiliar positions, photographs and clinic access IDs.

## Corridor status

| Status | Reach |
| --- | --- |
| User-approved finish | Fundadores–La Julia, 327.72 m. Ways 375279941, 375279942, 375279943, 1575107895, 975803779 and 560104833. |
| Previous local delivery | La Julia–Carrera 15 via Calle 9, 80.16 m. Way 375279944. |
| New local delivery | Carrera 15–Calle 8, 102.59 m. Way 375279945. |
| Independent treated node | Calle 6 junction 881234221, farther east, with existing trimmed patch. |
| Pending east | 541950713 and the avenue beyond toward Arboleda, La Rebeca and Comfamiliar. The immediate 51.94 m way shares 14.89 m of GIS centerline with Calle 8 541943834 and reaches 21.05% between fixed anchors with the current profile. |
| Pending west | Movich/Pereira Plaza toward Fundadores, including 652498909 and 375279939 near the approved section. |

## Chromium performance

The same two fixed cameras ran at 1280 × 800, low graphics, one tab and SwiftShader. Whole-frame counters come from the live renderer. Local triangle counts use road and detail triangle centers within 10 m of the new centerline. A road batch counts when any triangle falls within that corridor. The live camera still submits full batches.

| Counter | Before | After | Change |
| --- | ---: | ---: | ---: |
| Corridor road batches | 8 | 9 | +1 |
| Corridor road/detail triangles | 699 | 2,760 | +2,061 |
| Aerial frame draw calls | 62 | 62 | 0 |
| Aerial frame triangles | 3,477,077 | 3,479,308 | +2,231 |
| Street frame draw calls | 56 | 62 | +6 |
| Street frame triangles | 3,448,621 | 3,451,778 | +3,157 |

The whole-frame triangle increase is below 0.1% at either camera. A single fixed frame per view supplies draw-call and triangle evidence. FPS and hardware performance require a separate benchmark. The delivery adds no textures, building meshes or rendering-system changes.

## Verification and integration

- The focused geometry suite passed six tests. The extension retained five graph edges and the three mapped junctions. Across 115 carriageway points, the pavement had one hit per point and matched driving elevations within 1 cm. Independent checks found no sidewalk on 54 sampled side-street carriageway points and confirmed the previous Calle 9 zebra heights were identical.
- Chromium started on the preceding segment and reached station 105.01 m, 2.43 m past Calle 8. The maximum lateral deviation was 0.93 m. The largest between-frame elevation step was 0.189 m. Live traffic reached 40 simulated vehicles and 40 loaded vehicle models.
- The browser edited the new road node from local X 965.73 to 965.98, exported the project and parsed it with the changed coordinate and OSM ID intact. Three existing Chromium E2E tests passed, covering road editing, undo, layer visibility and IndexedDB transaction safety.
- Vitest passed 623 tests across 91 files. TypeScript, ESLint and Vite production build passed. Vite reported its existing mixed-import and chunk-size warnings.
- The host returned `immutable_review_transport_unsupported` before starting native immutable review. A separate independent geometry verification passed.

Use the local `codex/circunvalar-2` branch. Its parent `468e3c3` includes the prior Calle 9 work. The consolidated branch remains at `57cd1b0`. Performance and Gobernación deliveries remain on their separate branches.

```powershell
npm test -- tests/unit/gis/circunvalarContinuation.test.ts tests/unit/gis/circunvalarGrade.test.ts
node scripts/evidence/circunvalar-continuation.mjs after . docs/evidence/CIRCUNVALAR-2 --all calle8
```

Set `PEREIRA_CHROMIUM` to the path of an installed Chromium browser if needed. Use the same runner with `before` and an isolated checkout of `468e3c3` to reproduce the baseline pair. The traffic model in this revision is undirected. The test observes live traffic and verifies the underlying GIS connectivity separately.
