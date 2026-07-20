# MetricForge Product Requirements

## Product statement

MetricForge is an explainable, governed, local-first analytics workbench. Its promise is: **Build dashboards you can explain and trust.** It serves analysts and business operators who need self-service exploration without losing calculation provenance, metric meaning, or data-quality context.

## Product principles

1. Every result comes from validated DuckDB SQL and exposes its provenance.
2. Raw uploaded files remain in the browser unless a future user-enabled storage feature is introduced.
3. Warnings are deterministic, evidence-based, and advisory.
4. Reusable metrics have explicit ownership, grain, additivity, formatting, and lifecycle status.
5. A complete vertical slice is preferable to non-functional surface area.
6. The application never fabricates query results or presents inactive controls as working.

## Required user journey

A user can load the built-in synthetic e-commerce dataset or a CSV/Parquet file, review its inferred schema and profile, choose dimensions/measures/aggregation/chart/filter/sort settings, execute generated DuckDB SQL, render a chart or table, and inspect exactly how the result was calculated. Later milestones add dashboards, cross-filtering, governed metric authoring, fiscal calendars, changing targets, local persistence, and optional shareable metadata.

## Functional scope by capability

### Dataset ingestion and profiling

- Accept CSV, Parquet, and the bundled sample dataset.
- Enforce a configurable file-size limit and show parse/query errors.
- Generate a UUID-derived internal table name; never derive SQL identifiers from a filename.
- Profile exact row/column counts where practical, DuckDB type, semantic type, nulls, distinct values, numeric summary statistics, date ranges, top categorical values, constant/high-cardinality fields, likely identifiers, measures, and dimensions.
- Label sampled statistics when sampling is used.
- Provide overview cards, searchable categorized fields, paginated preview, overrides, and complete loading/empty/error/success states.

### Visual builder and query compiler

- Provide a desktop-first fields / visualization / configuration workspace with accessible click assignment.
- Support bar, line, scatter, KPI, and table visuals.
- Support dimensions, measures, aggregation, date grain, filters, sorting, limits, color/series, formatting, and tooltips.
- Central compiler functions validate all metadata and return executable SQL, display SQL, bound parameters, output metadata, source fields, deterministic explanation steps, and warnings.
- Allowlisted expressions include SUM, AVG, MIN, MAX, COUNT, COUNT DISTINCT, safe division, arithmetic, categorical/numeric/date/null filters, sorting, Top N, and day/week/month/quarter/year grouping.
- Reject unknown fields, operators, aggregations, and expression nodes. Quote identifiers, parameterize values, and cap output.

### Visualization and calculation inspector

- Build accessible Vega-Lite specifications separately from query compilation.
- Preserve temporal order, sensible axes, null/empty states, professional formatting, useful tooltips, and category limits.
- Dedicated React renderers may be used for KPI and tables.
- Every visual exposes its title, metric/definition, formula, aggregation, grouping, date/calendar context, filters, sorting, dataset/fingerprint, source fields, DuckDB SQL, bound values, execution duration, rows returned/available, timestamp, explanation, active warnings, result data, CSV download, and copy SQL action.

### Sample workspace

- Deterministically generate at least 10,000 e-commerce order-line rows using a fixed seed.
- Include repeated orders and order totals, non-additive margin percentage, nulls, high-cardinality products, an incomplete latest month, duplicates/invalid rows, a constant field, and changing monthly targets.
- Include no real personal or healthcare information.

### Dashboard and interaction backlog (Milestone 3)

- Use `react-grid-layout` for movable/resizable visual and text tiles.
- Duplicate, rename, edit, delete, save/restore, present, export/import, and validate dashboards.
- Persist metadata in IndexedDB.
- Cross-filter eligible visuals through the same compiler, show filter pills, exclude origin when appropriate, and support reset.

### Governed metrics and quality backlog (Milestone 4)

- Metric contracts include names, business definition, expression AST, semantic type, format, native grain, additivity, owner, lifecycle status, tags, timestamps, version, and validation.
- Visual formula authoring supports field references, constants, aggregates, arithmetic, protected division, and grouping—not raw SQL.
- Rules cover duplicate grain, repeated-value double counting, count versus distinct count, non-additive measures, average-of-averages, incomplete periods, high cardinality/null rates, constant fields, and zero denominators.

### Fiscal, targets, and recommendation backlog (Milestone 5)

- Configure fiscal start month, week start, year-label convention, and reporting date.
- Support fiscal periods/YTD/comparisons/rolling 12/completed-period logic with boundary tests.
- Support constant and time-varying targets, prior-period growth, and annual distribution; calculate variance, achievement, YTD, forecast, remaining amount, and required run rate.
- Recommend charts deterministically using types, cardinality, quality, additivity, temporal ordering, and sample size, while respecting explicit choices.

### Optional API and polish backlog (Milestone 6)

- FastAPI/Pydantic/SQLAlchemy/Alembic metadata service with SQLite development and PostgreSQL compatibility.
- CRUD for dashboards/metrics plus demonstration share tokens; raw data remains local by default.
- Docker documentation, final accessibility/performance review, screenshot automation, demo script, and resume notes.

## Domain and persistence requirements

Validated serializable Zod models cover Dataset, Field, MetricContract, VisualDefinition, Dashboard, QualityWarning, FiscalCalendar, and TargetDefinition. Persisted objects contain `schemaVersion`; imported dashboard JSON uses explicit migrations. IndexedDB stores metadata, definitions, layout, preferences, and dismissed warnings. Missing raw files are represented as a clear reload-required state using file fingerprints.

## UX and accessibility

Use a distinct, restrained visual identity suitable for dense analytical work at 1440×900 with a usable reduced layout. All interactive states (default, hover, selected, focus, disabled, loading, empty, error, success) are visible. Use semantic HTML, keyboard navigation, labelled icon controls, accessible dialogs, contrast-compliant colors, click alternatives to drag/drop, and screen-reader chart descriptions.

## Reliability, security, and performance

Provide error boundaries, friendly parsing/query errors, cancellation where practical, debounced updates, capped categories/results, paginated tables, DuckDB/worker cleanup, deterministic query caching, and no unhandled promise rejections. No arbitrary SQL, `eval`, unsafe identifiers, unvalidated imports, secret-bearing frontend configuration, implicit uploads, real sensitive data, or unescaped CSV exports are allowed.

## Quality gates

Meaningful unit tests cover compiler security/aggregations/filters/dates/metrics, schemas/migrations, fiscal boundaries, targets, warnings, recommendations, and Vega specs. Integration coverage exercises DuckDB-Wasm ingestion, profiling, compiled query execution, rendering, persistence, cross-filtering, and metrics as those milestones land. Playwright covers the sample vertical slice and later milestone workflows. Each milestone requires passing lint, strict typecheck, relevant tests, and production build with documentation synchronized to reality.
