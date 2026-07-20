# MetricForge Engineering Guide

## Project purpose

MetricForge is a local-first business-intelligence workbench for building dashboards that users can explain and trust. The verified implementation includes browser-local ingestion, DuckDB-Wasm profiling and querying, a metadata-driven visual builder, Vega-Lite charts, deterministic calculation inspectors, persisted dashboards, and real cross-filter interactions.

## Architecture

- `apps/web`: React/Vite product shell and feature UI.
- `packages/analytics-core`: framework-free TypeScript domain schemas, query compiler, profiler helpers, quality rules, recommendations, and Vega-Lite spec generation.
- `sample-data`: deterministic generated demonstration data.
- `scripts`: repository utilities such as sample-data generation.
- `docs`: product, architecture, decisions, implementation status, and demo material.

Browser data flows from a selected local file or bundled sample into DuckDB-Wasm. Metadata and visual definitions are validated with Zod. Only the central compiler emits SQL. The renderer consumes query results, never raw source data.

## Coding conventions

- TypeScript is strict; avoid `any`, unchecked casts, and non-null assertions.
- Keep analytics logic pure and React-free in `packages/analytics-core`.
- Validate persisted and imported objects with Zod.
- Use named exports except for React route/page boundaries.
- Prefer small functions, immutable updates, and deterministic output.
- Use semantic HTML, visible focus states, and accessible names.
- Format with Prettier and lint with ESLint.

## Commands

- `pnpm install`: install the workspace.
- `pnpm dev`: start the web app.
- `pnpm lint`: run ESLint.
- `pnpm typecheck`: run TypeScript checks.
- `pnpm test`: run unit and integration tests.
- `pnpm test:e2e`: run Playwright tests.
- `pnpm build`: create the production web build.
- `pnpm generate:sample-data`: regenerate deterministic sample CSV data.

## Testing requirements

Every behavior change needs meaningful coverage. Query/compiler security, schema validation, profiling inference, chart specifications, and warning rules require unit tests. User-critical vertical slices require browser tests. Before declaring work complete, run lint, typecheck, tests, sample generation, and the production build.

## Domain terminology

- **Dataset**: browser-local tabular source registered under an internally generated table name.
- **Field**: physical column plus semantic role and profiling metadata.
- **Visual definition**: validated metadata describing grouping, measures, filters, sorting, and chart type.
- **Metric contract**: governed reusable calculation represented as an expression AST.
- **Calculation inspector**: provenance view containing generated SQL, parameters, source fields, runtime facts, explanations, and warnings.
- **Quality warning**: deterministic, evidence-backed advisory; never an automatic query rewrite.
- **Grain**: fields that identify the meaning of one row.
- **Dashboard tile**: a persisted visual definition or explanatory text block with a grid layout record.
- **Interaction filter**: a validated mark selection propagated to eligible peer visuals but not its originating tile.

## Security rules

- Never execute arbitrary user SQL or use `eval`.
- Validate field references, functions, aggregations, filter operators, and imported JSON.
- Quote identifiers and bind values as query parameters.
- Generate internal table names independently of filenames.
- Keep uploaded raw data browser-local.
- Escape spreadsheet-formula prefixes in CSV exports.
- Never expose local filesystem paths or ship secrets to the frontend.

## Current milestone

Milestones 0–3 are complete: foundation, local analytics/profiling, visual builder, generated SQL, chart rendering, calculation inspection, dashboard persistence, tile lifecycle, JSON portability, presentation mode, and cross-filter interactions. Milestone 4 is next: governed metric editing and the expanded warning engine. Fiscal calendars/targets and the optional API remain later milestones.
