# Fundadores–La Julia road pilot

The pilot covers 327.72 m of Avenida Circunvalar across six connected OSM ways. The comparison uses `a624352` as the baseline and the same loaded Pereira world, model car, and chase camera in both runs. The [corridor inventory](../CIRCUNVALAR/README.md) documents where the OSM ways and the 10 m elevation grid came from.

## Grade and pavement

The ordinary pavement sampled the highest ground across the carriageway, lifted the profile to clear terrain between samples, and smoothed only upward. On Fundadores that preserved a 28% rise. The existing graded-street platforms also overlapped at the ends of the 10.53 m and 7.82 m ways near La Julia. In a trial with those defaults, the overlapping platforms caused steps of 1.21 m and 0.72 m at two junctions.

The six ways now use the existing graded-street pipeline with a 12% rise or fall limit and fixed junction elevations. The fit spreads terrain changes between these anchors. Junctions retain their shared height and short lateral approaches blend back into their existing profiles. The derived terrain is cut or filled under the avenue and cleared beneath the adjacent approaches. Small pieces of pavement fill the outer wedges between angled end rows at registered junctions. The rendered pieces and the driving surface share the same height.

| OSM way in route order | Baseline peak absolute grade | Pilot peak absolute grade |
| --- | ---: | ---: |
| `375279941` | 28.05% | 12.00% |
| `375279942` | 19.76% | 12.00% |
| `375279943` | 17.18% | 12.00% |
| `1575107895` | 16.36% | 12.00% |
| `975803779` | 12.10% | 8.99% |
| `560104833` | 7.68% | 5.07% |

The committed regression checks the seven shared junction heights, clearance beneath the pavement and lateral approaches, and the original deck heights of the nearest bridge at Calle 13. It also casts a ray at the visible La Julia gap from the baseline and checks the resulting pavement against the driving height. The 12% target is a gameplay choice. If an edit puts two fixed elevations too close together, the profile retains the connections and uses the least steep feasible grade between them.

## Driving comparison

The evidence script opens **Conducir**, confirms the compact GLB's four wheels, and drives using the simulator's throttle, steering, and brake inputs. Both runs start at Fundadores and stop just past the connection at La Julia. The screenshots show the same three places, with the car braking before the second and third frames.

Both runs passed the 327.72 m end of the pilot and stopped near station 334.6 m. Before reaching La Julia, the largest observed elevation change between sampled browser frames went from 0.53 m to 0.13 m. That observation depends on frame timing. The peak road grades in the table above come from the pavement geometry.

| Chase camera | Baseline | Pilot |
| --- | --- | --- |
| Fundadores departure | [Before](antes-fundadores.png) | [After](despues-fundadores.png) |
| First climb, around station 32 m | [Before](antes-pendiente.png) | [After](despues-pendiente.png) |
| La Julia approach, around station 326 m | [Before](antes-la-julia.png) | [After](despues-la-julia.png) |

The pilot changes derived elevations around the six ways. It uses the original route, pavement width, and junction memberships. The side streets and the continuation beyond La Julia retain their existing grades beyond the local tie-ins.

## Reproduce

Run the focused checks from the pilot checkout. For the capture, use Chromium with WebGL. The script accepts an optional `PEREIRA_CHROMIUM` executable path and serves the selected checkout on `127.0.0.1:5197`.

```text
npm test -- tests/unit/gis/circunvalarGrade.test.ts tests/unit/domain/geometry/boundedGrade.test.ts tests/unit/state/worldStore.test.ts
node scripts/evidence/circunvalar-drive.mjs antes <checkout-of-a624352>
node scripts/evidence/circunvalar-drive.mjs despues .
```
