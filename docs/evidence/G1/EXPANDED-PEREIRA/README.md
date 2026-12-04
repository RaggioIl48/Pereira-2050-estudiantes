# Expanded Pereira verification — 2026-11-10

Isolated branch: codex/expanded-pereira, baseline b9c2eb2. No merge into the active checkout.

- Focused RED: missing map selector/cache module, then two missing-destination/round-trip cases. GREEN:31focused assertions.
- Independent checks: TypeScript0, ESLint0, Vitest239/239 (30files), production build0 (695modules). Existing React act/mixed modelLoader import/bundle-size warnings remain.
- Chromium final scenario:1/1PASS,2.3minutes. Two earlier test-harness failures were corrected: toolbox open preference and an insufficient restore-load wait; application code needed no correction from those failures.
- Browser verified Providencia building delete/undo, six destination jumps, expanded save/reload/restore, and byte-identical preserved center save. Center35m/expanded45m cathedral edits stayed independent; expanded restore returned25m; returning to center retained35m. No uncaught page errors.
- [Actual Providencia screenshot](providencia-expanded.png) was inspected by the coordinator: expanded geometry visible, Providencia and La Lorena labels and sector controls present. The panel's45m cathedral is a test edit, not source elevation data.
- Parent spot check: typecheck and git diff whitespace check passed.
- Native immutable review: unavailable (immutable_review_transport_unsupported); no review/consent/receipt generated and no mode preference changed. This is a preview, not stable-version approval.

Reproduce: npm run typecheck; npm run lint; npm test; npm run build. Run tests/e2e/expanded-city.spec.ts with the preview on its own port/browser context; do not reuse a server owned by another checkout. Generated .cache/expanded-playwright.config.ts used127.0.0.1:5181 and test output under ignored.cache.

Risk: item1 (saved-data preservation); independent source inspection and public-UI storage isolation checks passed.
