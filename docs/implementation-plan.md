# MetricForge Implementation Plan

Status legend: ✅ complete, 🚧 in progress, ⬜ backlog.

## Milestone 0 — Foundation (✅)

Dependencies: Node 20+, Corepack/pnpm.

Tasks: scaffold the pnpm monorepo; establish strict TypeScript, Vite, React, Tailwind, linting, formatting, Vitest, and Playwright; add persistent documentation and CI; generate deterministic sample data; create the professional application shell.

Acceptance criteria:

- Development server starts.
- Production build succeeds.
- Tests execute.
- `pnpm generate:sample-data` creates at least 10,000 deterministic rows.

## Milestone 1 — Local analytics engine and profiling (✅)

Dependencies: Milestone 0, DuckDB-Wasm browser bundle.

Tasks: initialize/release DuckDB resources; load bundled CSV and user CSV/Parquet files; fingerprint sources; extract schemas; infer roles/types; run real profile queries; render field search, statistics, and paginated preview; expose clear file/query states.

Acceptance criteria:

- Sample data and valid local CSV/Parquet files can be loaded.
- Displayed field/schema/profile facts come from DuckDB queries.
- Invalid/oversized files show actionable errors.
- Profiler tests pass.

## Milestone 2 — Visual builder and SQL inspector (✅)

Dependencies: Milestone 1 and stable domain schemas.

Tasks: implement pure validated compiler functions; add field assignment and five chart types; filters/sort/date grouping/limits; execute bound queries; translate data to accessible Vega-Lite; add KPI/table renderers; implement deterministic inspector, copy, underlying data, and safe CSV download.

Acceptance criteria:

- Revenue by Region executes real generated SQL.
- SQL and parameters are visible.
- Aggregation/filter changes alter SQL and results.
- Compiler, renderer, and vertical-slice tests pass.

## Milestone 3 — Dashboards and interactions (✅)

Tasks: grid canvas, tile lifecycle, text tiles, presentation mode, IndexedDB save/restore, JSON migration/import/export, interaction filters, pills, origin exclusion, and reset.

Acceptance criteria: multiple visuals share a dataset; clicking Region filters eligible peers; reset removes interaction filters; dashboards survive reload.

## Milestone 4 — Governed metrics and warning engine (⬜)

Tasks: metric editor/AST/validation/versioning/data dictionary; full deterministic warning engine; double-counting, non-additivity, and incomplete-period UX.

Acceptance criteria: reusable Profit Margin metric works; invalid formulas fail validation; `SUM(order_total)` and `SUM(margin_percentage)` produce the expected warnings; rule tests pass.

## Milestone 5 — Fiscal calendar, targets, recommendations (⬜)

Tasks: centralized fiscal SQL expressions and comparisons; changing monthly schedules and performance calculations; quality-aware recommendations with reasons.

Acceptance criteria: April fiscal grouping and boundary cases are correct; target metrics are correct; recommendations are explained; boundary tests pass.

## Milestone 6 — Persistence API and portfolio polish (⬜)

Tasks: FastAPI metadata CRUD/share layer, migrations, Docker setup, API tests, accessibility/performance review, screenshots, polished README/demo/resume notes.

Acceptance criteria: API and CI pass; clean-clone demo is documented and reproducible; major console errors are eliminated; limitations are candid.

## Dependency graph

`M0 → M1 → M2 → M3 → M4 → M5 → M6`. Later milestones are not partially implemented during the current delivery.

## Current delivery checklist

- [x] Existing Milestones 0–2 repository and Git state inspected; the verified baseline was preserved before Milestone 3 changes.
- [x] Engineering guide and persistent product/architecture/decision documentation created.
- [x] Milestone 0 acceptance criteria verified: sample generation, dev server, tests, and production build pass.
- [x] Milestone 1 acceptance criteria verified: browser-local sample ingestion/profile and file-loading code paths are functional with visible errors.
- [x] Milestone 2 acceptance criteria verified: Revenue by Region, inspector SQL, aggregation warning, and browser tests pass.
- [x] Milestone 3 acceptance criteria verified: peer cross-filtering/origin exclusion, interaction reset, tile lifecycle, presentation mode, and IndexedDB reload restoration pass.
- [x] Dashboard imports are versioned, migrated, validated, and checked against the active dataset fingerprint.
- [x] Lint, typecheck, 30 Vitest tests, 8 Playwright tests, sample generation, and production build recorded as passing on 2026-07-20.
