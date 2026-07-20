# Technical Decision Log

## D001 — Browser-local DuckDB-Wasm

**Decision:** Execute ingestion, profiling, and analytical SQL in DuckDB-Wasm in a dedicated browser worker.

**Why:** It satisfies the local-first privacy promise, supports CSV/Parquet and analytical SQL without a service, and gives the inspector genuine query provenance.

**Consequences:** Browser memory limits must be explicit, worker/database resources require cleanup, and uploaded bytes may need reloading after a new session.

## D002 — Pure analytics core package

**Decision:** Domain schemas, compiler, inference, warnings, recommendations, and chart specs live in a React-free TypeScript package.

**Why:** Security-critical SQL generation and domain logic remain deterministic and independently testable.

## D003 — Metadata, never raw SQL, crosses the UI boundary

**Decision:** UI state stores validated visual/metric metadata. Only the compiler creates SQL.

**Why:** This prevents injection-prone ad hoc SQL and ensures every renderer and future dashboard interaction follows identical semantics.

## D004 — Zod at trust boundaries

**Decision:** Validate domain objects, form submissions, imports, and future persisted migrations using Zod.

**Why:** TypeScript types disappear at runtime; local files and saved JSON remain untrusted inputs.

## D005 — Vega-Lite plus dedicated KPI/table renderers

**Decision:** Use Vega-Lite for bar, line, and scatter marks; render KPIs and tables as accessible React components.

**Why:** Vega-Lite provides declarative, testable chart specs while native HTML is more accessible for scalar/table output.

## D006 — Deterministic synthetic CSV

**Decision:** Generate the demonstration CSV with a fixed custom PRNG and ISO-formatted values.

**Why:** Tests and screenshots need stable values, while intentional data traps demonstrate explainability features without personal data.

## D007 — Defer milestone surface area completely

**Decision:** Do not add inactive dashboard, metric-editor, fiscal/target, or API controls during Milestones 0–2.

**Why:** The current delivery explicitly values a fully working vertical slice and prohibits misleading placeholders.

## D008 — Persist definitions, not datasets or query results

**Decision:** Store versioned dashboard metadata in IndexedDB through Dexie, but keep raw upload bytes and query result caches out of persisted dashboard records.

**Why:** This preserves the browser-local privacy boundary, keeps saved configurations portable and reviewable, and prevents stale analytical output from being presented as current. Fingerprints reconnect uploaded sources; the bundled sample can be deterministically reloaded.

## D009 — Model cross-filters as compiler inputs

**Decision:** A mark click creates validated interaction-filter metadata. Pure core logic excludes the originating tile and merges filters into peer visual definitions before invoking the existing central compiler.

**Why:** Dashboard interactions inherit the same field validation, identifier quoting, parameter binding, limits, explanations, and inspector provenance as manually configured filters.
