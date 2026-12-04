# Map selector — Codex review

Antigravity delivered the selector in 25601d8 (handoff fbe84e9). Codex preserved that implementation and completed the requested save/reload verification.

## Corrections
- Opening Centro from demo now exits the demonstration without saving its seed. Regression observed failing before the fix.
- IndexedDB writes wait for transaction completion before resolving. A real Chromium regression aborted a transaction after its put request succeeded: the baseline falsely reported success while retaining the previous value. The correction rejects that save, preventing navigation.
- The selector browser scenario now edits the same building to 35m in Centro and 45m in Pereira ampliada, switches through the real buttons and reloads both cities. The original Antigravity browser scenario only alternated maps and did not edit or reload them.

## Verification
- Typecheck, lint, 256/256 unit/integration tests and build passed.
- Independent read-only inspection found no concrete change-caused blockers. Runtime proof comes from the browser checks, not that inspection.
- Chromium selector PASS (1.9min): center35m and expanded45m retained across real selector switches and reloads of both maps. Restore/isolation PASS (1.8min): restoring expanded resets25m and clears only its own record, center35m remains unchanged. Abort-after-put regression PASS (2.8s): failed commit preserves the previous stored value. Initial combined browser run timed out waiting for attribution after reload/restore; isolated reruns passed without further production changes. Cause of the initial loading timeout is not established; retain this limitation rather than treating it as a proven code fix. Final result: three browser scenarios passed across the isolated runs.
- Known warnings: React act in existing tests, mixed modelLoader import, bundle size above 500KB.
- Additional native immutable review is unavailable (`immutable_review_transport_unsupported`, not_started). The review preference was not changed; no receipt or approval was created.

## Next Antigravity assignment
Read `handoffs/2026-11-11-AG-GRAFICA-MOVILIDAD-1-encargo.md`: street-level materials, facades, lighting, lightweight car/bus/articulated-bus art and measured performance. Prepared only, not dispatched; no second source writer started.

## Future transit
The official Megabús website publishes route descriptions and some operating hours. This investigation did not establish a complete dated GTFS feed, all-stop departure times or a live vehicle feed. A simulation following a timetable is different from displaying actual vehicle GPS positions.

Start with one officially documented corridor, match it to connected directed roads and stops, then add a simulation clock and scheduled departures. Verify map coverage before claiming a complete line; the current expanded map does not automatically cover every route.

References consulted on 2026-11-11:
- https://www.megabus.gov.co/index.php/servicios/rutas
- https://megabus.gov.co/index.php/servicios/rutas/horarios-rutas
- https://www.paradoxinteractive.com/games/cities-skylines-ii/features/traffic-ai
- https://www.transportfever2.com/wiki/gamemanual/simulationoverview.html
- https://docs.beamng.com/world_editor/tools/traffic_manager/
- https://sumo.dlr.de/docs/Tools/Import/GTFS.html

Risk: item 1 (save preservation; transaction confirmation shared by existing autosave).
