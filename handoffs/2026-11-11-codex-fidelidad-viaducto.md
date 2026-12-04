# Viaduct appearance and graphics workflow

## Photographic reference

The [2006 photograph by ledpup](https://commons.wikimedia.org/wiki/File:El_Viaducto,_Pereira,_Colombia.jpg) and the [2017 photograph by lmlMILLAlml](https://commons.wikimedia.org/wiki/File:Viaducto-Pereira.jpg) show grey concrete diamond pylons, light stays and railings, and red steel underneath the deck. The model uses an approximate daytime palette and tapered towers. The photographs are references only. The model's simplified railing, deck and terrain still differ from the actual structure.

The final captures live in `docs/evidence/G1/VIADUCTO-FIDELIDAD/`. The overview uses Antigravity's 1280×720 camera and target from `01-viaducto-lugar-overview.png`. The lateral frame uses camera `(692, 29, -277)` with the same target. The walking capture follows the normal **Lugares → Viaducto → Caminar** route.

## Repeatable city-art workflow

1. Pick one recognizable street or landmark, and save the reference date, source, license, scale and two fixed cameras (street and overview). Capture the existing city at both cameras before changing materials or meshes.
2. Model bespoke landmarks in Blender and export a self-contained GLB in metres. Review geometry, materials and texture sizes in [glTF Transform](https://github.com/donmccurdy/glTF-Transform) and validate the result with the [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator). Keep the editable .blend as the authoring source. The current importer accepts up to 10 MB and expects embedded resources without required Draco, Meshopt or KTX2 compression.
3. Use original or appropriately licensed assets and record attribution. Reserve bespoke meshes for recognizable places. Reuse and instance street furniture and use shared building materials where possible. Use the existing procedural geometry for interactive roads and other editable elements.
4. Compare the same cameras in the running city with Playwright. The viaduct spec now writes fresh screenshots under `.cache/viaduct-visual/`, keeping the Antigravity evidence available for comparison. [Microsoft Playwright MCP](https://github.com/microsoft/playwright-mcp) is useful for interactive browser inspection. Playwright tests in Git remain the repeatable acceptance check.
5. Profile a representative view with [Spector.js](https://github.com/BabylonJS/Spector.js). Compare draw calls, triangles and frame times on the same device at the same viewport and DPR. Record median and p95 after warmup. Treat software-rendered results as specific to the tested configuration.

[Community MCP for Blender](https://github.com/ahujasid/mcp-for-blender) can automate scene inspection, modeling and exports, and supports running Blender Python. For a future pilot, review its permissions and try it on a disposable local .blend. None of the external tools were installed for this delivery.

## Corridor decisions

- Endpoint clipping alone left severe grades and worsened the north approach. The final cut fades only at the nearby abutment end of a segment. The terrain blends to one profile per approach. On the shipped grid Ferrocarril goes from +68.33% to +5.97%, Megabús from −23.11% to −5.86%, and Simón Bolívar from −26.55% to −11.00%. The bounded independent recheck measured zero changed cells outside 140 m of either abutment, zero main junction gap, and at least 1.66 m sampled clearance beyond the end transitions. These are model measurements.
- Two-lane, one-way attributes and the two restricted Megabús branches come from the cached OSM snapshot. Preserve `access=no`, `bus=yes` and `psv=yes` separately. [OSM's PSV category](https://wiki.openstreetmap.org/wiki/Key:psv) can include taxis, so local signs or official rules are needed for a narrower classification. The inspector exposes the source restriction by stable road ID, including for existing saves. Routing and turn constraints remain pending.
- Entering Caminar from the named viaduct starts on its outer footway. Walking clicks consider the deck and terrain. The interior footway grade eases from about −12.6% to −11.6% without moving the level ramp crossing.
