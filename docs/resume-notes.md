# Resume Notes

## Concise project description

MetricForge is a browser-local business-intelligence workbench that profiles user datasets, compiles validated metadata into DuckDB-Wasm SQL, renders Vega-Lite visualizations, and explains every result with deterministic provenance and data-quality evidence.

## Resume bullets

- Architected a strict-TypeScript analytics platform using React, DuckDB-Wasm, Apache Arrow, Vega-Lite, Zod, and a framework-free compiler package, enabling real CSV/Parquet profiling and SQL-backed visualization entirely in the browser.
- Designed an allowlisted metadata-to-SQL compiler with quoted identifiers, bound filter parameters, stable aliases, safe-division ASTs, result caps, and injection tests, pairing every visualization with deterministic calculation provenance.
- Built a fixed-seed 13.5K-row commerce test corpus containing duplicate grain, repeated order totals, non-additive rates, nulls, high cardinality, and incomplete periods; implemented evidence-backed aggregation warnings and accessible analytical UI states.

## Technical challenges solved

- Kept browser upload bytes private while supporting analytical SQL and Parquet.
- Separated visual metadata, query compilation, execution, and rendering for testability and security.
- Normalized Arrow values across a worker boundary and exposed execution evidence without fabricating telemetry.
- Balanced dense desktop analytics controls with keyboard-accessible assignment and Radix dialog semantics.

## Interview talking points

- Why central query compilation is both a security boundary and a provenance feature.
- Why a metric needs grain and additivity metadata in addition to a formula.
- How repeated order-level totals create plausible but wrong numbers at order-line grain.
- Tradeoffs of DuckDB-Wasm: privacy and portability versus bundle/memory cost.
- How deterministic fixtures make warning heuristics and portfolio demos reproducible.

## Honest limitations

Current completion stops after Milestone 2. Dashboards, persistence, cross-filtering, metric-authoring UI, fiscal/target calculations, and the optional API are documented backlog. Profiling favors accuracy over large-file sampling optimizations, and the initial bundle is heavier than desired.
