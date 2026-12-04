# Fundadores–La Julia continuous street pilot

The 327.72 m pilot uses the bounded road profiles from `b5f4833` and the street kit from `76062ae`. It keeps the 12% grade limit and the seven junction anchors. The new detail follows the six pilot ways, with local tie-ins where they meet another road.

## Simulator comparison

The reference is `b5f4833` with its grading fix active. Both columns use the same camera positions and the low graphics preset in the running simulator.

| View | Before | After |
| --- | --- | --- |
| Aerial corridor | [Before](antes-aerea-corredor.png) | [After](despues-aerea-corredor.png) |
| Aerial crossing and La Julia tie-in | [Before](antes-aerea-la-julia.png) | [After](despues-aerea-la-julia.png) |
| Fundadores at street level | [Before](antes-calle-fundadores.png) | [After](despues-calle-fundadores.png) |
| La Julia at street level | [Before](antes-calle-la-julia.png) | [After](despues-calle-la-julia.png) |

[Driving capture](conduccion-la-julia.png). Chromium enters **Conducir**, confirms the compact car's four wheels, and uses the simulator's throttle, steering and brake controls to cross La Julia. The final run reached station 335.39 m. The pedestrian check enters **Peatonal** and verifies movement with the normal keyboard input. The final run moved 5.39 m. The matched street-level frames use an orbital camera at the same low viewpoint for both revisions.

## Geometry and materials

- The renderer clips overlapping pilot and approach faces in plan, brings cut edges to the shared pavement and retains the existing outside wedges. The bounded pilot profiles supply the carriageway elevations.
- Kerbs, gutters and sidewalks follow the cross-section. Inside corners share a miter, outside corners use a bevel, and crossings taper to the carriageway. The outer verge slopes to the terrain and uses its existing map.
- The kit manifest supplies metric repeats of 6 m for urban asphalt, 8 m for aged asphalt, 2.4 m for sidewalk concrete and 2 m for curb and gutter. Crossings blend the two asphalt sets. Lane and zebra decals use the manifest dimensions.
- Sidewalk dimensions and crossing positions are estimates for the pilot. The source GIS and the grade model are unchanged. Continuous elements use procedural geometry with the kit's maps. The complete kit also remains available for later use.

## Verify or integrate

The focused tests cover a synthetic crossing, the four shipped crossings, the La Julia wedge, a sidewalk bevel, sidewalk clearance, marking dimensions and the 12% grade. All 502 tests passed, along with TypeScript, lint and the production build. An independent pass sampled 2,100 points in the full city mesh. Each sample found one carriageway surface, within 3.8 mm of the driving height. The same points hit 252 overlaps in the reference.

Run the checks in the pilot checkout.

```powershell
npm test -- tests/unit/domain/geometry/pilotPavement.test.ts tests/unit/gis/circunvalarGrade.test.ts
npm test
npm run typecheck
npm run lint
npm run build
node scripts/evidence/circunvalar-continuous.mjs despues .
node scripts/evidence/circunvalar-drive.mjs comprobacion . <capture-output-directory>
```

To regenerate the **Before** column, pass `antes` and a checkout of `b5f4833` to `circunvalar-continuous.mjs`. If Chromium needs a specific executable, set `PEREIRA_CHROMIUM` before running either script.

After accepting the pilot, run this command in the destination checkout if it still points to `a624352`. It fast-forwards that local branch and retains both original deliveries.

```powershell
git merge --ff-only codex/circunvalar-continua
```

If the destination contains additional commits, create a local integration branch from that destination and merge the pilot there. Run the same checks before advancing the destination.
