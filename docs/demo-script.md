# Five-minute Demo Script

## Runnable Milestones 0–2 sequence

1. Start on the source chooser and emphasize that uploaded bytes stay in the browser.
2. Load the e-commerce sample and show the 13,570-row/19-field overview.
3. Select Product and Shipping Days to show high-cardinality and missing-value evidence; demonstrate role/semantic overrides.
4. Open Build, select Region and Revenue, sort descending, and run the real DuckDB query.
5. Open **How was this calculated?** and point out the dialect label, stable aliases, bound values, source fingerprint, rows, duration, deterministic explanation, underlying data, and safe CSV export.
6. Change Revenue to Order Total and run again; explain why repeated order-level values can be double counted across order lines.
7. Change to Order Date + Revenue to show the line-chart recommendation and date-grain control.
8. Switch among bar, table, and KPI-compatible arrangements to show rendering/query separation.

## Full product sequence after Milestones 3–5

The following is the committed backlog—not available controls in the current build: create Profit Margin as a governed safe-division metric, configure an April fiscal year, add changing monthly targets, assemble/rescale dashboard tiles, cross-filter by Region, reset interactions, and save/reopen the dashboard. This section becomes the primary five-minute script only after its acceptance tests pass.
