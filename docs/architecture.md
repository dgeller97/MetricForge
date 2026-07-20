# MetricForge Architecture

```mermaid
flowchart LR
  U["User / local file"] --> I["Ingestion UI"]
  S["Bundled sample CSV"] --> I
  I --> D["DuckDB-Wasm + browser worker"]
  D --> P["Profiler"]
  P --> M["Validated dataset metadata"]
  M --> B["Visual builder"]
  B --> C["analytics-core query compiler"]
  B --> A["Dashboard canvas"]
  A --> C
  A --> F["Interaction filters"]
  F --> C
  C -->|"SQL + bound parameters"| D
  D --> R["Arrow / row results"]
  R --> V["Vega-Lite, KPI, table renderers"]
  C --> X["Calculation inspector"]
  R --> X
  Q["Quality rules"] --> X
  A --> IDB["Dexie / IndexedDB"]
  IDB -->|"validated restore"| A
```

## Component boundaries

`packages/analytics-core` owns Zod domain models, identifier and parameter safety, the visual query compiler, semantic inference helpers, warning primitives, and Vega-Lite specification construction. It has no React dependency and is unit-testable in Node.

`apps/web` owns browser lifecycle: file selection, DuckDB-Wasm initialization and cleanup, Zustand UI state, query execution, accessible React views, and error/loading feedback. UI components never concatenate SQL.

## Data ingestion flow

The bundled sample is fetched or a user selects CSV/Parquet. The browser computes a fingerprint and assigns a UUID-derived internal table. DuckDB-Wasm registers the bytes without uploading them, creates a view/table using its readers, extracts the schema, and executes profiling queries. Expensive distributions may sample while row counts stay exact when practical.

## Query compilation flow

The builder emits a Zod-validated `VisualDefinition`. The compiler validates every referenced field against `Dataset.fields`, allowlists aggregations/operators/date grains, quotes internal identifiers, binds filter values positionally, produces stable aliases, and enforces a limit. Its result contains executable/display SQL, parameters, output metadata, required fields, explanation steps, and compiler warnings.

## Visualization flow

DuckDB returns Arrow-backed results which the web boundary normalizes to serializable rows. A separate spec builder maps result metadata to Vega-Lite. KPI and table views use dedicated renderers. Chart changes do not alter query semantics unless their required field arrangement differs.

## Calculation-inspector flow

The inspector joins immutable compiler metadata with execution facts (duration, returned/available rows, timestamp, fingerprint) and deterministic quality findings. Copy/download actions operate on this record. Explanations are metadata-derived and require no network model.

## Dashboard and interaction flow

A completed visual definition is copied into a versioned dashboard tile. `react-grid-layout` owns pointer-driven position and size changes on a 12-column snapping grid while Zustand retains the serializable layout, and compact Vega views refit when their tile changes size. Clicking a supported Vega mark creates an interaction filter keyed by its source tile and physical field; clicking the selected mark again removes it. Pure analytics-core logic excludes that filter from the origin, merges it into eligible peer visual definitions, and sends every resulting query through `compileVisualQuery`; dashboard components do not construct SQL.

## Persistence flow

Dexie persists Zod-validated dashboard metadata, visual/text tiles, layouts, filters, and source identity in IndexedDB; query results and raw upload bytes are not persisted. The bundled sample reloads automatically before restoring a saved dashboard. Uploaded sources show an explicit reload state and must match the stored SHA-256 fingerprint. Exported JSON is schema-versioned, migrated, validated, and fingerprint-checked before entering workspace state.

## Warning-engine flow (Milestone 4)

Profile evidence, declared grain, selected fields, metric additivity, and visual configuration feed pure rules. Rules return structured severity/confidence/evidence/correction records. They never rewrite the query automatically.
