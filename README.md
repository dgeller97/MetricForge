# MetricForge

**Build dashboards you can explain and trust.**

MetricForge is a local-first, quality-aware BI workbench. It profiles CSV and Parquet files in the browser, compiles visual definitions into validated DuckDB SQL, renders real query results, and exposes calculation provenance beside every chart.

![MetricForge visual builder](docs/images/visual-builder.png)

## Why it exists

Traditional self-service BI makes it easy to create a number and surprisingly difficult to prove what that number means. MetricForge focuses on the trust layer: source grain, aggregation safety, field quality, deterministic explanations, governed calculations, and transparent SQL.

## Working functionality (Milestones 0–2)

- Browser-local DuckDB-Wasm engine with bundled workers and WASM modules—no API key or data upload.
- Deterministic 13,570-row e-commerce sample with repeated order totals, non-additive percentages, nulls, high cardinality, duplicates, invalid data, an incomplete month, a constant field, and changing target metadata.
- Real CSV and Parquet registration, safe UUID-derived table names, SHA-256 fingerprints, file-size enforcement, and visible parsing errors.
- Exact row/schema facts; per-field null/distinct/min/max/average/deviation/top-value profiles; semantic/role inference and overrides; 50-row preview.
- Bar, line, scatter, KPI, and table modes driven by a central validated query compiler.
- Allowlisted aggregations, date grains, sorting, result limits, parameter-bound filters, quoted identifiers, stable aliases, and protected metric-expression division.
- Accessible Vega-Lite rendering, quality-aware chart recommendations, non-additive and repeated-order-total warnings.
- Calculation inspector with DuckDB SQL, bound parameters, source fields, deterministic explanation, fingerprint, execution timing, underlying rows, safe CSV export, and copy action.

## Architecture

The pnpm monorepo separates the React browser boundary from pure analytics logic:

- `apps/web`: React 19, Vite, Tailwind, Radix dialogs, Zustand, DuckDB-Wasm, and Vega-Lite.
- `packages/analytics-core`: Zod domain schemas, semantic inference, SQL compiler, quality rules, recommendations, and chart-spec construction. It has no React dependency.
- `sample-data` and `scripts`: fixed-seed generated CSV and monthly targets.

See [docs/architecture.md](docs/architecture.md) for component and data-flow diagrams and [docs/decision-log.md](docs/decision-log.md) for tradeoffs.

## Setup

Requirements: Node.js 20+ and pnpm 9.15.9.

```bash
npm install --global pnpm@9.15.9
pnpm install
pnpm generate:sample-data
pnpm dev
```

Open `http://localhost:5173`.

## Development commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm screenshot
```

Playwright needs Chromium once per machine: `pnpm exec playwright install chromium`.

## Sample workflow

Load the e-commerce sample, open **Build**, choose **Region** for X and **Revenue** for Y, run the query, and open **How was this calculated?**. Then select **Order Total** and run again to see the repeated-value double-counting advisory.

## Privacy and security model

Raw files remain in the current browser process. MetricForge generates internal table identifiers independently of filenames, validates schema references/operators/aggregations, binds filter values, rejects raw metric SQL and unsafe expression nodes, caps results, and escapes spreadsheet formula prefixes during CSV export. There is no server in the current release.

## Known limitations

- Milestone 3+ features (dashboards, IndexedDB persistence, cross-filtering, governed metric editor, fiscal/target UI, and optional API) are deliberately not partially exposed.
- Profiling currently performs exact per-field queries and is optimized for local, moderate-size files rather than multi-gigabyte sources.
- DuckDB and Vega make the production payload comparatively large; future work will lazy-load visualization code and evaluate smaller DuckDB bundle delivery.
- Browser upload bytes must be reselected after a reload.
- Parquet is supported by DuckDB-Wasm, but automated browser coverage currently focuses on sample/CSV ingestion.

## Roadmap

The next milestone is a movable/resizable dashboard canvas with IndexedDB save/restore, validated JSON import/export, presentation mode, and real cross-filter propagation/reset. See [docs/implementation-plan.md](docs/implementation-plan.md).

## License

MIT. See [LICENSE](LICENSE).
